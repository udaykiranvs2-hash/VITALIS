import supabase from '../config/supabase.js';
import { createLLMProvider } from '../ai/llm/factory.js';
import { GeminiEmbeddingProvider } from '../ai/embeddings/provider.js';
import { VectorStore } from '../ai/vector/search.js';
import { EmergencyEngine } from '../ai/rag/emergency.engine.js';
import { FollowUpEngine } from '../ai/rag/followup.engine.js';
import { RagRetriever } from '../ai/rag/retriever.js';
import { SymptomAnalysisService } from '../ai/rag/analyzer.js';
import { NormalizerEngine } from '../ai/rag/normalizer.engine.js';
import { buildLocalSymptomAssessment } from '../services/ai.service.js';
import {
  predictSymptomsWithML,
  getSpecialistForDisease,
  getMLSymptomCatalog,
  getMLHealth
} from '../services/ml.service.js';
import { getRecommendedDoctors, buildMedicationGuidance } from '../services/careGuidance.service.js';

const emergencyEngine = new EmergencyEngine();

// Initialize the RAG AI Architecture using Dependency Injection (fallback / enrichment)
let aiService = null;
try {
  if (process.env.GEMINI_API_KEY) {
    const llmProvider = createLLMProvider();
    const embeddingProvider = new GeminiEmbeddingProvider(process.env.GEMINI_API_KEY);
    const vectorStore = new VectorStore(embeddingProvider);

    const normalizerEngine = new NormalizerEngine(llmProvider);
    const followupEngine = new FollowUpEngine(llmProvider);
    const ragRetriever = new RagRetriever(vectorStore);

    aiService = new SymptomAnalysisService(normalizerEngine, emergencyEngine, followupEngine, ragRetriever, llmProvider);
    console.log('[SymptomController] AI Architecture initialized successfully.');
  }
} catch (err) {
  console.warn('[SymptomController] AI Services initialization failed:', err.message);
}

const buildResultFromML = ({
  mlResult,
  emergencyWarning,
  symptomsList,
  duration,
  severity,
  historyList,
  allergiesList,
  medsList
}) => {
  const topDisease = mlResult.possibleConditions[0];
  const suggestedSpecialist = getSpecialistForDisease(topDisease);

  const summaryPoints = [];
  if (mlResult.description) {
    summaryPoints.push(mlResult.description);
  }
  summaryPoints.push(
    `LightGBM model matched ${mlResult.matchedSymptoms.length} symptom feature(s): ${mlResult.matchedSymptoms.join(', ')}.`
  );
  if (mlResult.unmatchedSymptoms?.length) {
    summaryPoints.push(
      `Additional reported context noted for review: ${mlResult.unmatchedSymptoms.join(', ')}.`
    );
  }
  if (duration || severity) {
    summaryPoints.push(
      `Reported duration: ${duration || 'unspecified'} with ${severity || 'moderate'} severity (clinical urgency tier: ${mlResult.severityScore}/5).`
    );
  }

  const preventionSteps = mlResult.precautions?.length
    ? mlResult.precautions.map((item) => item.charAt(0).toUpperCase() + item.slice(1))
    : [
        'Stay well-hydrated and prioritize 7–8 hours of restful sleep.',
        'Monitor your symptoms closely over the next 24–48 hours.'
      ];

  const nextSteps = [
    `Consult a ${suggestedSpecialist} for clinical confirmation and personalized care.`,
    'Keep track of any new or worsening symptoms, temperature changes, or medication reactions.'
  ];
  if (historyList) nextSteps.push(`Share your medical history (${historyList}) during your consultation.`);
  if (allergiesList) nextSteps.push(`Remind your clinician of your allergies (${allergiesList}).`);
  if (medsList) nextSteps.push(`Review current medications (${medsList}) before starting new treatments.`);
  if (emergencyWarning) {
    nextSteps.unshift(emergencyWarning.message);
  }

  return {
    needsFollowUp: false,
    disclaimer: 'This assessment combines trained ML predictions with educational guidance and is not a substitute for professional medical diagnosis.',
    emergencyWarning,
    possibleConditions: mlResult.possibleConditions,
    confidence: mlResult.confidence,
    severityLevel: emergencyWarning ? 'emergency' : (severity || 'moderate'),
    suggestedSpecialist,
    summaryPoints,
    preventionSteps,
    nextSteps,
    mlAnalysis: {
      model: mlResult.model,
      matchedSymptoms: mlResult.matchedSymptoms,
      unmatchedSymptoms: mlResult.unmatchedSymptoms,
      predictions: mlResult.predictions,
      severityScore: mlResult.severityScore,
      featureDrivers: mlResult.featureDrivers
    }
  };
};

export const getSymptomCatalog = async (_req, res) => {
  try {
    const [symptoms, mlHealth] = await Promise.all([getMLSymptomCatalog(), getMLHealth()]);
    return res.status(200).json({ symptoms, mlHealth });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to load symptom catalog.' });
  }
};

export const assessSymptoms = async (req, res) => {
  try {
    const { age, gender, duration, severity, symptoms, medicalHistory, allergies, medications, lifestyle } = req.body;

    // Validate incoming payload
    if (!age || !gender || !symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({ message: 'Age, gender, and at least one symptom are required.' });
    }

    const symptomsList = symptoms.join(', ');
    const historyList = Array.isArray(medicalHistory) ? medicalHistory.join(', ') : '';
    const allergiesList = Array.isArray(allergies) ? allergies.join(', ') : '';
    const medsList = Array.isArray(medications) ? medications.join(', ') : '';

    const [emergencyResult, mlResult] = await Promise.all([
      emergencyEngine.evaluate(symptoms, { age, gender, duration, severity }),
      predictSymptomsWithML({
        symptoms,
        age,
        gender,
        duration,
        severity,
        medicalHistory,
        allergies
      })
    ]);

    let emergencyWarning = null;
    if (emergencyResult.isEmergency) {
      emergencyWarning = {
        headline: '🚨 Emergency Warning',
        message: emergencyResult.immediateAction || 'Immediate emergency care is advised. Your symptoms indicate a potentially serious condition.'
      };
    }

    let result;

    if (mlResult && mlResult.matched && mlResult.possibleConditions?.length > 0) {
      result = buildResultFromML({
        mlResult,
        emergencyWarning,
        symptomsList,
        duration,
        severity,
        historyList,
        allergiesList,
        medsList
      });
    } else if (aiService) {
      try {
        // Route through the RAG + LLM orchestrator when symptoms are outside ML vocabulary or ML is offline
        const aiResult = await aiService.analyze({
          symptoms,
          profile: {
            age,
            gender,
            duration,
            severity,
            medicalHistory: historyList,
            allergies: allergiesList,
            medications: medsList,
            lifestyle
          }
        });

        if (aiResult.emergency) {
          emergencyWarning = {
            headline: '🚨 Emergency Warning',
            message: 'Immediate emergency care is advised. Your symptoms indicate a potentially serious condition.'
          };
        }

        if (aiResult.needsFollowUp) {
          result = {
            needsFollowUp: true,
            questions: aiResult.questions,
            disclaimer: 'This assessment is informational only and is not a substitute for professional medical advice.',
          };
        } else {
          result = {
            needsFollowUp: false,
            disclaimer: 'This assessment is informational only and is not a substitute for professional medical advice.',
            emergencyWarning,
            possibleConditions: aiResult.possibleConditions || [],
            confidence: aiResult.confidence || '70%',
            severityLevel: severity || 'moderate',
            suggestedSpecialist: aiResult.specialist || 'General Physician',
            summaryPoints: aiResult.summaryPoints || [
              `You are currently experiencing ${symptomsList} for ${duration || 'a few days'} with ${severity || 'moderate'} severity.`,
              'Your body is actively working to manage your health and restore your natural metabolic balance.',
              'Prioritizing rest and proper care now will support your body\'s natural recovery.'
            ],
            preventionSteps: aiResult.preventionSteps || [
              'Drink plenty of warm fluids (water, herbal teas, or clear broths) throughout the day to stay well-hydrated.',
              'Get at least 7 to 8 hours of quiet, restful sleep each night to rebuild strength.',
              'Avoid cold drafts, heavy or fried foods, and strenuous physical exertion while recovering.',
              'Practice good hygiene and wash hands frequently to protect against secondary infections.'
            ],
            nextSteps: aiResult.nextSteps || []
          };
        }
      } catch (aiError) {
        console.error('[SymptomController] AI Analysis Error:', aiError.message);
        result = null;
      }
    }

    if (!result) {
      result = buildLocalSymptomAssessment({ age, gender, symptoms, duration, severity });
    }

    if (!result.needsFollowUp) {
      result.recommendedDoctors = getRecommendedDoctors({
        suggestedSpecialist: result.suggestedSpecialist,
        age,
        limit: 3
      });
      result.medicationGuidance = buildMedicationGuidance({
        age,
        symptoms,
        possibleConditions: result.possibleConditions,
        medicalHistory,
        allergies,
        medications,
        emergencyWarning: result.emergencyWarning,
        severityTier: result.mlAnalysis?.severityScore ?? (result.severityLevel === 'severe' ? 2 : 3)
      });
    }

    // Persist to Supabase if available
    if (supabase) {
      const payload = {
        user_id: req.userId,
        demographics: { age, gender },
        symptoms: {
          symptomsList,
          duration,
          severity,
          medicalHistory: historyList,
          allergies: allergiesList,
          medications: medsList,
          lifestyle
        },
        ai_assessment: result,
        severity_level: result.severityLevel || 'unknown'
      };

      const { error } = await supabase.from('symptom_history').insert([payload]);

      if (error) {
        console.error('Error inserting into symptom_history:', error.message);
      }
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error('Symptom assessment error:', error.message);
    return res.status(500).json({ message: 'Internal server error during assessment.' });
  }
};

export const getSymptomHistory = async (req, res) => {
  try {
    if (!supabase) {
      return res.status(200).json([]);
    }

    // Explicitly filter by user_id = req.userId to enforce access control
    const { data, error } = await supabase
      .from('symptom_history')
      .select('*')
      .eq('user_id', req.userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching symptom history:', error.message);
      return res.status(500).json({ message: 'Failed to fetch history.' });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error('Symptom history fetch error:', error.message);
    return res.status(500).json({ message: 'Internal server error fetching history.' });
  }
};

export const deleteSymptomHistoryItem = async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ message: 'History entry ID is required.' });
    }
    if (!supabase) {
      return res.status(503).json({ message: 'Database service unavailable.' });
    }

    const { data, error } = await supabase
      .from('symptom_history')
      .delete()
      .eq('id', id)
      .eq('user_id', req.userId)
      .select('id');

    if (error) {
      console.error('Error deleting symptom history item:', error.message);
      return res.status(500).json({ message: 'Failed to delete symptom history entry.' });
    }
    if (!data || data.length === 0) {
      return res.status(404).json({ message: 'Symptom history entry not found.' });
    }

    return res.status(200).json({ message: 'History entry deleted.', deletedId: id });
  } catch (error) {
    console.error('Symptom history delete error:', error.message);
    return res.status(500).json({ message: 'Internal server error deleting history.' });
  }
};

export const deleteSymptomHistoryBatch = async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids)
      ? req.body.ids.map((id) => String(id).trim()).filter(Boolean)
      : [];

    if (ids.length === 0) {
      return res.status(400).json({ message: 'Please select at least one history entry to delete.' });
    }
    if (!supabase) {
      return res.status(503).json({ message: 'Database service unavailable.' });
    }

    const { data, error } = await supabase
      .from('symptom_history')
      .delete()
      .in('id', ids)
      .eq('user_id', req.userId)
      .select('id');

    if (error) {
      console.error('Error deleting symptom history batch:', error.message);
      return res.status(500).json({ message: 'Failed to delete selected history entries.' });
    }

    const deletedIds = (data || []).map((row) => row.id);
    return res.status(200).json({
      message: `Deleted ${deletedIds.length} history ${deletedIds.length === 1 ? 'entry' : 'entries'}.`,
      deletedIds
    });
  } catch (error) {
    console.error('Symptom history batch delete error:', error.message);
    return res.status(500).json({ message: 'Internal server error deleting selected history.' });
  }
};
