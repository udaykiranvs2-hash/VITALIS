const ML_SERVICE_URL = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8001').replace(/\/$/, '');

const DISEASE_SPECIALIST_MAP = {
  'acute copd exacerbation / infection': 'Pulmonologist',
  'acute dystonic reactions': 'Neurologist / Emergency Medicine',
  'acute laryngitis': 'ENT Specialist',
  'acute otitis media': 'ENT Specialist',
  'acute pulmonary edema': 'Cardiologist / Emergency Medicine',
  'acute rhinosinusitis': 'ENT Specialist',
  'allergic sinusitis': 'Allergist / ENT Specialist',
  'anaphylaxis': 'Emergency Medicine / Allergist',
  'anemia': 'Hematologist / General Physician',
  'atrial fibrillation': 'Cardiologist',
  'boerhaave': 'Gastroenterologist / Emergency Surgery',
  'bronchiectasis': 'Pulmonologist',
  'bronchiolitis': 'Pulmonologist / Pediatrician',
  'bronchitis': 'Pulmonologist / General Physician',
  'bronchospasm / acute asthma exacerbation': 'Pulmonologist',
  'chagas': 'Infectious Disease Specialist / Cardiologist',
  'chronic rhinosinusitis': 'ENT Specialist',
  'cluster headache': 'Neurologist',
  'croup': 'ENT Specialist / Pediatrician',
  'ebola': 'Infectious Disease Specialist',
  'epiglottitis': 'ENT Specialist / Emergency Medicine',
  'gerd': 'Gastroenterologist',
  'guillain-barré syndrome': 'Neurologist',
  'hiv (initial infection)': 'Infectious Disease Specialist',
  'influenza': 'General Physician',
  'inguinal hernia': 'General Surgeon',
  'larygospasm': 'ENT Specialist / Emergency Medicine',
  'localized edema': 'General Physician / Nephrologist',
  'myasthenia gravis': 'Neurologist',
  'myocarditis': 'Cardiologist',
  'pancreatic neoplasm': 'Gastroenterologist / Oncologist',
  'panic attack': 'Psychiatrist / General Physician',
  'pericarditis': 'Cardiologist',
  'pneumonia': 'Pulmonologist',
  'possible nstemi / stemi': 'Cardiologist / Emergency Medicine',
  'psvt': 'Cardiologist',
  'pulmonary embolism': 'Pulmonologist / Emergency Medicine',
  'pulmonary neoplasm': 'Pulmonologist / Oncologist',
  'sle': 'Rheumatologist',
  'sarcoidosis': 'Pulmonologist / Rheumatologist',
  'scombroid food poisoning': 'General Physician / Allergist',
  'spontaneous pneumothorax': 'Pulmonologist / Emergency Medicine',
  'spontaneous rib fracture': 'Orthopedic Specialist',
  'stable angina': 'Cardiologist',
  'tuberculosis': 'Pulmonologist / Infectious Disease Specialist',
  'urti': 'General Physician',
  'unstable angina': 'Cardiologist / Emergency Medicine',
  'viral pharyngitis': 'General Physician / ENT Specialist',
  'whooping cough': 'Pulmonologist / General Physician',
};

let cachedCatalog = null;

export const getSpecialistForDisease = (diseaseName) => {
  if (!diseaseName) return 'General Physician';
  return DISEASE_SPECIALIST_MAP[diseaseName.trim().toLowerCase()] || 'General Physician';
};

export const predictSymptomsWithML = async ({
  symptoms,
  age,
  gender,
  duration,
  severity,
  medicalHistory,
  allergies,
}) => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/predict`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symptoms,
        age,
        gender,
        duration,
        severity,
        medicalHistory,
        allergies,
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      console.warn(`[MLService] Prediction returned HTTP ${response.status}`);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.warn('[MLService] ML inference unavailable, falling back:', error.message);
    return null;
  }
};

export const getMLSymptomCatalog = async () => {
  if (cachedCatalog && cachedCatalog.length > 0) {
    return cachedCatalog;
  }

  try {
    const response = await fetch(`${ML_SERVICE_URL}/symptoms`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) return [];
    const data = await response.json();
    cachedCatalog = Array.isArray(data?.symptoms) ? data.symptoms : [];
    return cachedCatalog;
  } catch {
    return [];
  }
};

export const getMLHealth = async () => {
  try {
    const response = await fetch(`${ML_SERVICE_URL}/health`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!response.ok) return { status: 'unavailable' };
    return await response.json();
  } catch {
    return { status: 'unavailable' };
  }
};
