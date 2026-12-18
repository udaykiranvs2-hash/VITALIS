import doctorData from '../data/doctorData.js';

/**
 * Selects up to `limit` matching doctors from doctorData based on the suggested specialist and patient age.
 */
export const getRecommendedDoctors = ({ suggestedSpecialist = 'General Physician', age, limit = 3 }) => {
  const specialistTokens = String(suggestedSpecialist)
    .toLowerCase()
    .split(/[/,&]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const numericAge = Number(age);
  const isPediatric = !Number.isNaN(numericAge) && numericAge > 0 && numericAge < 18;

  const scored = doctorData.map((doc) => {
    const docSpec = (doc.specialty || '').toLowerCase();
    let score = 0;

    if (specialistTokens.some((tok) => docSpec.includes(tok) || tok.includes(docSpec))) {
      score += 10;
    }
    if (isPediatric && docSpec.includes('pediatric')) {
      score += 8;
    }
    if (docSpec.includes('general physician')) {
      score += 3;
    }
    if (doc.isOnline) {
      score += 2;
    }
    if (doc.badge === 'Available Now') {
      score += 1;
    }
    score += (doc.rating || 0) * 0.1;

    return { doc, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map(({ doc }) => ({
    id: doc.id,
    name: doc.name,
    specialty: doc.specialty,
    experience: doc.experience,
    rating: doc.rating,
    reviewsCount: doc.reviewsCount,
    city: doc.city,
    state: doc.state,
    area: doc.area,
    languages: doc.languages,
    fee: doc.fee,
    photo: doc.photo,
    bio: doc.bio,
    qualifications: doc.qualifications,
    availableSlots: doc.availableSlots || [],
    isOnline: doc.isOnline,
    isInClinic: doc.isInClinic,
    badge: doc.badge
  }));
};

const OTC_CATALOG = [
  {
    id: 'otc-paracetamol',
    name: 'Paracetamol (Acetaminophen)',
    category: 'Fever & Pain Relief',
    triggers: ['fever', 'body', 'muscle', 'pain', 'headache', 'sore throat', 'urti', 'influenza', 'pharyngitis', 'bronchitis', 'otitis', 'dengue', 'malaria'],
    purpose: 'Reduces fever, headache, body aches, and mild-to-moderate pain.',
    typicalAdultGuidance: 'Adults: 500 mg every 6–8 hours as needed (max 3,000–4,000 mg in 24 hours).',
    caution: 'Avoid combining with other cold/flu medicines that already contain paracetamol; avoid alcohol or liver disease.',
    conflicts: {
      allergies: ['paracetamol', 'acetaminophen', 'tylenol', 'dolo', 'crocin'],
      conditions: ['liver', 'cirrhosis', 'hepatitis']
    }
  },
  {
    id: 'otc-ibuprofen',
    name: 'Ibuprofen (NSAID)',
    category: 'Anti-inflammatory Pain Relief',
    triggers: ['body', 'muscle', 'joint', 'back', 'neck', 'rib', 'arthritis', 'spondylosis', 'otitis', 'headache'],
    purpose: 'Eases musculoskeletal pain, joint stiffness, inflammation, and fever.',
    typicalAdultGuidance: 'Adults: 200–400 mg every 6–8 hours after food (max 1,200 mg/day OTC).',
    caution: 'Take with food. Avoid if you have stomach ulcers, acid reflux/GERD, kidney issues, asthma triggered by NSAIDs, or suspected Dengue.',
    conflicts: {
      allergies: ['ibuprofen', 'nsaid', 'aspirin', 'naproxen', 'painkiller'],
      conditions: ['ulcer', 'gerd', 'gastritis', 'kidney', 'renal', 'asthma', 'dengue', 'bleeding'],
      medications: ['aspirin', 'warfarin', 'clopidogrel', 'blood thinner', 'nsaid']
    }
  },
  {
    id: 'otc-cetirizine',
    name: 'Cetirizine 10 mg (or Loratadine 10 mg)',
    category: 'Antihistamine / Allergy Relief',
    triggers: ['runny', 'stuffy', 'nose', 'sneezing', 'allergy', 'allergic', 'sinusitis', 'itchy', 'rash', 'hives', 'urti'],
    purpose: 'Relieves sneezing, runny nose, itchy/watery eyes, and mild allergic skin itching.',
    typicalAdultGuidance: 'Adults: 10 mg once daily (prefer evening for Cetirizine if it causes mild drowsiness).',
    caution: 'May cause mild drowsiness in some people; avoid driving if drowsy.',
    conflicts: {
      allergies: ['cetirizine', 'loratadine', 'antihistamine']
    }
  },
  {
    id: 'otc-saline-spray',
    name: 'Isotonic Saline Nasal Spray & Steam',
    category: 'Decongestant (Non-medicated)',
    triggers: ['runny', 'stuffy', 'nose', 'congestion', 'sinusitis', 'rhinosinusitis', 'urti', 'cold', 'sore throat'],
    purpose: 'Clears nasal congestion and sinus pressure safely without rebound congestion.',
    typicalAdultGuidance: '1–2 sprays per nostril as needed + warm steam inhalation 1–2 times daily.',
    caution: 'Safe non-drug option; keep nasal spray nozzle clean and avoid sharing.',
    conflicts: {}
  },
  {
    id: 'otc-cough',
    name: 'Dextromethorphan (Dry Cough) / Guaifenesin (Wet Cough)',
    category: 'Cough Relief',
    triggers: ['cough', 'phlegm', 'bronchitis', 'bronchiectasis', 'whooping', 'laryngitis', 'urti'],
    purpose: 'Calms dry irritating cough (Dextromethorphan) or thins chest mucus (Guaifenesin).',
    typicalAdultGuidance: 'Follow bottle label every 6–8 hours; pair with warm water or honey (adults/children > 1 yr).',
    caution: 'Check labels for hidden paracetamol or decongestants. Avoid Dextromethorphan if taking MAOIs or SSRIs without checking a pharmacist.',
    conflicts: {
      allergies: ['dextromethorphan', 'guaifenesin'],
      medications: ['ssri', 'maoi', 'fluoxetine', 'sertraline']
    }
  },
  {
    id: 'otc-antacid',
    name: 'OTC Antacid / Famotidine 20 mg',
    category: 'Acid & Stomach Relief',
    triggers: ['heartburn', 'acid', 'reflux', 'gerd', 'stomach', 'abdominal', 'acidity', 'indigestion', 'ulcer'],
    purpose: 'Neutralizes stomach acid and relieves burning chest/upper-abdominal discomfort.',
    typicalAdultGuidance: 'Antacid liquid/chewables after meals or Famotidine 20 mg once daily before a meal.',
    caution: 'Seek medical care promptly if pain radiates to the arm/jaw, or if you have black stools or persistent vomiting.',
    conflicts: {
      allergies: ['famotidine', 'omeprazole', 'antacid']
    }
  },
  {
    id: 'otc-ors',
    name: 'Oral Rehydration Salts (ORS)',
    category: 'Hydration & Electrolyte Support',
    triggers: ['diarrhea', 'diarrhoea', 'vomiting', 'nausea', 'fever', 'dehydration', 'gastroenteritis', 'chills'],
    purpose: 'Restores water and essential electrolytes lost from fever, sweating, vomiting, or diarrhea.',
    typicalAdultGuidance: 'Dissolve 1 standard ORS packet in 1 liter of clean drinking water and sip frequently.',
    caution: 'Seek urgent care if unable to keep fluids down for >24 hours, or if there is blood in stool.',
    conflicts: {}
  },
  {
    id: 'otc-topical',
    name: 'Calamine Lotion (or Hydrocortisone 1% Cream)',
    category: 'Topical Skin Relief',
    triggers: ['rash', 'itching', 'lesions', 'hives', 'skin', 'fungal', 'psoriasis'],
    purpose: 'Soothes localized itching, mild skin irritation, and non-infected rashes.',
    typicalAdultGuidance: 'Apply a thin layer to clean, intact skin 1–2 times daily for short-term relief.',
    caution: 'Do not apply hydrocortisone to broken skin, open sores, or suspected fungal/bacterial infections without a clinician check.',
    conflicts: {
      allergies: ['hydrocortisone', 'steroid', 'calamine']
    }
  }
];

const hasMatch = (haystack, needles = []) =>
  needles.some((needle) => haystack.includes(needle.toLowerCase()));

/**
 * Generates safe, non-prescription OTC & self-care medication suggestions when immediate doctor access is unavailable.
 * Automatically holds OTC suggestions in emergencies and filters out items conflicting with allergies/history/meds.
 */
export const buildMedicationGuidance = ({
  age,
  symptoms = [],
  possibleConditions = [],
  medicalHistory = [],
  allergies = [],
  medications = [],
  emergencyWarning = null,
  severityTier = 3
}) => {
  const isEmergency = Boolean(emergencyWarning) || Number(severityTier) === 1;

  if (isEmergency) {
    return {
      emergencyHold: true,
      notice: 'Your assessment flagged urgent or high-severity symptoms. Do NOT rely on self-medication or delay care — seek immediate emergency or in-person medical evaluation.',
      options: [],
      filteredOut: [],
      disclaimer: 'Emergency symptoms require prompt clinical evaluation rather than over-the-counter self-treatment.'
    };
  }

  const numericAge = Number(age);
  const isMinor = !Number.isNaN(numericAge) && numericAge > 0 && numericAge < 18;

  const searchCorpus = [
    ...(Array.isArray(symptoms) ? symptoms : [symptoms]),
    ...(Array.isArray(possibleConditions) ? possibleConditions : [possibleConditions])
  ]
    .join(' ')
    .toLowerCase();

  const allergyText = (Array.isArray(allergies) ? allergies.join(' ') : String(allergies || '')).toLowerCase();
  const historyText = [
    ...(Array.isArray(medicalHistory) ? medicalHistory : [medicalHistory]),
    ...(Array.isArray(possibleConditions) ? possibleConditions : [possibleConditions])
  ]
    .join(' ')
    .toLowerCase();
  const medsText = (Array.isArray(medications) ? medications.join(' ') : String(medications || '')).toLowerCase();

  const matched = [];
  const filteredOut = [];

  for (const item of OTC_CATALOG) {
    if (!hasMatch(searchCorpus, item.triggers)) {
      continue;
    }

    const conflictReasons = [];
    if (item.conflicts.allergies && hasMatch(allergyText, item.conflicts.allergies)) {
      conflictReasons.push('reported allergy');
    }
    if (item.conflicts.conditions && hasMatch(historyText, item.conflicts.conditions)) {
      conflictReasons.push('medical history / condition risk');
    }
    if (item.conflicts.medications && hasMatch(medsText, item.conflicts.medications)) {
      conflictReasons.push('potential medication interaction');
    }

    if (conflictReasons.length > 0) {
      filteredOut.push({
        name: item.name,
        reason: `Excluded due to ${conflictReasons.join(' and ')}.`
      });
      continue;
    }

    matched.push({
      id: item.id,
      name: item.name,
      category: item.category,
      purpose: item.purpose,
      typicalAdultGuidance: isMinor
        ? 'Under 18: Do not use standard adult dosing — confirm weight-based pediatric dose with a pharmacist or clinician.'
        : item.typicalAdultGuidance,
      caution: item.caution
    });
  }

  // Always offer hydration support if nothing specific matched
  if (matched.length === 0) {
    const ors = OTC_CATALOG.find((item) => item.id === 'otc-ors');
    if (ors) {
      matched.push({
        id: ors.id,
        name: ors.name,
        category: ors.category,
        purpose: 'Supports baseline hydration and recovery while arranging medical advice.',
        typicalAdultGuidance: ors.typicalAdultGuidance,
        caution: ors.caution
      });
    }
  }

  return {
    emergencyHold: false,
    notice: 'If you are unable to consult a doctor right away, these common over-the-counter (OTC) options may help relieve temporary symptoms. Always verify suitability and dosing with a pharmacist.',
    options: matched.slice(0, 4),
    filteredOut,
    disclaimer: 'OTC suggestions are informational support only—not a prescription. Stop use and seek medical care if symptoms worsen, persist beyond 48–72 hours, or red-flag signs develop.'
  };
};
