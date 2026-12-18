import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, BrainCircuit, Building, Calendar, CheckCircle2,
  MapPin, Pill, ShieldCheck, Star, Stethoscope, Video
} from 'lucide-react';
import { bookAppointment } from '../api/api.js';

/**
 * Shared detailed view for a symptom assessment (live result or saved history record).
 */
export default function SymptomAssessmentDetails({
  assessment,
  patientContext = null,
  onToast = () => {}
}) {
  const [bookingSlotKey, setBookingSlotKey] = useState('');
  const [bookedSlots, setBookedSlots] = useState({});

  if (!assessment) return null;

  const handleBookDoctorSlot = async (doctor, slot) => {
    const [datePart, timePart] = String(slot || '').split(' ');
    const date = datePart || '2026-12-19';
    const time = timePart || '10:00';
    const key = `${doctor.id}:${slot}`;
    setBookingSlotKey(key);
    try {
      await bookAppointment({
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        date,
        time
      });
      setBookedSlots((prev) => ({ ...prev, [doctor.id]: `${date} at ${time}` }));
      onToast(`Appointment booked with ${doctor.name} on ${date} at ${time}.`);
    } catch (err) {
      onToast(err?.response?.data?.message || 'Unable to book appointment right now.');
    } finally {
      setBookingSlotKey('');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {patientContext && (
        <div style={{ background: 'var(--surface-strong)', borderRadius: '14px', padding: '1rem 1.15rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.75rem', fontSize: '0.86rem' }}>
          {patientContext.age && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>PATIENT</span>
              <strong>{patientContext.age} yrs · {patientContext.gender || 'N/A'}</strong>
            </div>
          )}
          {patientContext.duration && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>DURATION</span>
              <strong>{patientContext.duration}</strong>
            </div>
          )}
          {patientContext.symptomsList && (
            <div style={{ gridColumn: '1 / -1' }}>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>REPORTED SYMPTOMS</span>
              <strong>{patientContext.symptomsList}</strong>
            </div>
          )}
          {patientContext.medicalHistory && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>MEDICAL HISTORY</span>
              <span>{patientContext.medicalHistory}</span>
            </div>
          )}
          {patientContext.allergies && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>ALLERGIES</span>
              <span>{patientContext.allergies}</span>
            </div>
          )}
          {patientContext.medications && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>CURRENT MEDICATIONS</span>
              <span>{patientContext.medications}</span>
            </div>
          )}
          {patientContext.lifestyle && (
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: '0.76rem' }}>LIFESTYLE</span>
              <span>
                {[
                  patientContext.lifestyle.activityLevel && `${patientContext.lifestyle.activityLevel} activity`,
                  patientContext.lifestyle.sleepHours && `${patientContext.lifestyle.sleepHours} sleep`,
                  patientContext.lifestyle.stressLevel && `${patientContext.lifestyle.stressLevel} stress`
                ].filter(Boolean).join(' · ')}
              </span>
            </div>
          )}
        </div>
      )}

      {assessment.emergencyWarning ? (
        <div className="emergency-banner" style={{ background: 'rgba(218, 68, 83, 0.12)', border: '1px solid rgba(218, 68, 83, 0.3)', borderRadius: '16px', padding: '1.25rem', color: 'var(--danger)', display: 'flex', gap: '0.85rem' }}>
          <AlertTriangle size={24} style={{ flexShrink: 0 }} />
          <div>
            <strong style={{ fontSize: '1.05rem' }}>{assessment.emergencyWarning.headline}</strong>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.92rem' }}>{assessment.emergencyWarning.message}</p>
          </div>
        </div>
      ) : null}

      <div className="result-grid">
        <article>
          <h3 style={{ fontSize: '0.9rem', color: 'var(--muted)', margin: '0 0 0.5rem 0' }}>POSSIBLE CONDITIONS</h3>
          <ul style={{ paddingLeft: '1.2rem', margin: 0 }}>
            {assessment.possibleConditions?.map((condition, index) => (
              <li key={index} style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '0.25rem' }}>{condition}</li>
            ))}
          </ul>
        </article>
        <article>
          <h3 style={{ fontSize: '0.9rem', color: 'var(--muted)', margin: '0 0 0.5rem 0' }}>CONFIDENCE</h3>
          <p style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--primary)', margin: 0 }}>{assessment.confidence || 'N/A'}</p>
        </article>
        <article>
          <h3 style={{ fontSize: '0.9rem', color: 'var(--muted)', margin: '0 0 0.5rem 0' }}>SEVERITY LEVEL</h3>
          <p style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--text)', margin: 0, textTransform: 'capitalize' }}>
            {assessment.severityLevel || patientContext?.severity || 'moderate'}
          </p>
        </article>
        <article>
          <h3 style={{ fontSize: '0.9rem', color: 'var(--muted)', margin: '0 0 0.5rem 0' }}>SUGGESTED SPECIALIST</h3>
          <p style={{ fontWeight: 600, color: 'var(--text)', margin: 0 }}>{assessment.suggestedSpecialist || 'General Physician'}</p>
        </article>
      </div>

      {assessment.summaryPoints?.length > 0 && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '16px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', color: '#166534', margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <CheckCircle2 size={18} color="#16a34a" /> Symptom Summary & Body Insights
          </h3>
          <ul style={{ paddingLeft: '1.25rem', margin: 0, color: '#1e293b' }}>
            {assessment.summaryPoints.map((item, index) => (
              <li key={index} style={{ marginBottom: '0.45rem', lineHeight: '1.55' }}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {assessment.preventionSteps?.length > 0 && (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '16px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', color: '#1e40af', margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <ShieldCheck size={18} color="#2563eb" /> Prevention Steps & Daily Precautions
          </h3>
          <ul style={{ paddingLeft: '1.25rem', margin: 0, color: '#1e293b' }}>
            {assessment.preventionSteps.map((item, index) => (
              <li key={index} style={{ marginBottom: '0.45rem', lineHeight: '1.55' }}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {assessment.nextSteps?.length > 0 && (
        <div style={{ background: 'var(--surface-strong)', borderRadius: '16px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', margin: '0 0 0.75rem 0' }}>Recommended Next Steps</h3>
          <ul style={{ paddingLeft: '1.25rem', margin: 0, color: 'var(--text)' }}>
            {assessment.nextSteps.map((item, index) => (
              <li key={index} style={{ marginBottom: '0.4rem' }}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {assessment.mlAnalysis && (
        <div style={{ background: 'var(--surface-strong)', border: '1px solid rgba(37, 99, 235, 0.25)', borderRadius: '16px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '1rem', margin: '0 0 0.75rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--primary)' }}>
            <BrainCircuit size={18} /> ML Model Breakdown ({assessment.mlAnalysis.model})
          </h3>
          {assessment.mlAnalysis.predictions?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '0.85rem' }}>
              {assessment.mlAnalysis.predictions.map((pred, idx) => (
                <div key={idx}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: '0.2rem' }}>
                    <strong>{pred.disease}</strong>
                    <span>{pred.probability}%</span>
                  </div>
                  <div style={{ height: '6px', background: 'rgba(148, 163, 184, 0.25)', borderRadius: '999px', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, pred.probability)}%`, height: '100%', background: 'var(--primary)', borderRadius: '999px' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {assessment.mlAnalysis.matchedSymptoms?.length > 0 && (
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: '0 0 0.35rem 0' }}>
              <strong>Matched symptoms:</strong> {assessment.mlAnalysis.matchedSymptoms.join(', ')}
            </p>
          )}
          {assessment.mlAnalysis.featureDrivers?.length > 0 && (
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)', margin: 0 }}>
              <strong>Top SHAP drivers:</strong> {assessment.mlAnalysis.featureDrivers.map((d) => `${d.symptom} (${d.impact >= 0 ? '+' : ''}${d.impact})`).join(', ')}
            </p>
          )}
        </div>
      )}

      {assessment.recommendedDoctors?.length > 0 && (
        <div style={{ background: 'var(--surface-strong)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '16px', padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem' }}>
            <h3 style={{ fontSize: '1.05rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text)' }}>
              <Stethoscope size={18} color="var(--primary)" /> Recommended Doctors to Consult
            </h3>
            <Link to="/app/doctors" style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--primary)', textDecoration: 'none' }}>
              Browse all doctors &rarr;
            </Link>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1rem' }}>
            {assessment.recommendedDoctors.map((doc) => {
              const bookedInfo = bookedSlots[doc.id];
              return (
                <article key={doc.id} style={{ background: 'var(--surface)', border: '1px solid rgba(148, 163, 184, 0.22)', borderRadius: '14px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <img
                      src={doc.photo}
                      alt={doc.name}
                      style={{ width: '52px', height: '52px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <h4 style={{ margin: 0, fontSize: '0.98rem', color: 'var(--text)' }}>{doc.name}</h4>
                      <p style={{ margin: '0.15rem 0', fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 600 }}>{doc.specialty}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8rem', color: 'var(--muted)' }}>
                        <Star size={13} fill="#fbbf24" color="#fbbf24" />
                        <span>{doc.rating} ({doc.reviewsCount})</span>
                        <span>•</span>
                        <span>{doc.experience}+ yrs</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <MapPin size={13} /> {doc.area}, {doc.city}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.35rem' }}>
                      <span><strong style={{ color: 'var(--text)' }}>₹{doc.fee}</strong> consultation fee</span>
                      <span style={{ display: 'inline-flex', gap: '0.35rem' }}>
                        {doc.isOnline && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', padding: '0.15rem 0.45rem', borderRadius: '999px', background: 'rgba(37, 99, 235, 0.1)', color: 'var(--primary)', fontSize: '0.74rem' }}><Video size={11} /> Online</span>}
                        {doc.isInClinic && <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', padding: '0.15rem 0.45rem', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.1)', color: '#059669', fontSize: '0.74rem' }}><Building size={11} /> In-clinic</span>}
                      </span>
                    </div>
                  </div>

                  {bookedInfo ? (
                    <div style={{ marginTop: 'auto', padding: '0.55rem 0.75rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.14)', color: '#047857', fontSize: '0.83rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <CheckCircle2 size={15} /> Booked for {bookedInfo}
                    </div>
                  ) : (
                    <div style={{ marginTop: 'auto' }}>
                      <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <Calendar size={12} /> Quick Book Available Slot:
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {(doc.availableSlots || []).slice(0, 3).map((slot) => {
                          const isBusy = bookingSlotKey === `${doc.id}:${slot}`;
                          return (
                            <button
                              key={slot}
                              type="button"
                              disabled={Boolean(bookingSlotKey)}
                              onClick={() => handleBookDoctorSlot(doc, slot)}
                              style={{
                                padding: '0.35rem 0.6rem',
                                borderRadius: '8px',
                                border: '1px solid rgba(37, 99, 235, 0.3)',
                                background: 'rgba(37, 99, 235, 0.08)',
                                color: 'var(--primary)',
                                fontSize: '0.77rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              {isBusy ? 'Booking…' : slot}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {assessment.medicationGuidance && (
        <div style={{ background: assessment.medicationGuidance.emergencyHold ? 'rgba(218, 68, 83, 0.1)' : 'var(--surface-strong)', border: assessment.medicationGuidance.emergencyHold ? '1px solid rgba(218, 68, 83, 0.35)' : '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '16px', padding: '1.25rem' }}>
          <h3 style={{ fontSize: '1.05rem', margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.45rem', color: assessment.medicationGuidance.emergencyHold ? 'var(--danger)' : 'var(--text)' }}>
            <Pill size={18} color={assessment.medicationGuidance.emergencyHold ? 'var(--danger)' : '#d97706'} />
            {assessment.medicationGuidance.emergencyHold
              ? 'Medication Self-Care Held — Seek Immediate Care'
              : 'If You Cannot Consult a Doctor Immediately (Temporary OTC Relief)'}
          </h3>
          <p style={{ margin: '0 0 0.9rem 0', fontSize: '0.9rem', color: 'var(--text)', lineHeight: '1.5' }}>
            {assessment.medicationGuidance.notice}
          </p>

          {!assessment.medicationGuidance.emergencyHold && assessment.medicationGuidance.options?.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.85rem', marginBottom: '0.85rem' }}>
              {assessment.medicationGuidance.options.map((med) => (
                <article key={med.id} style={{ background: 'var(--surface)', border: '1px solid rgba(148, 163, 184, 0.22)', borderRadius: '12px', padding: '0.9rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <strong style={{ fontSize: '0.95rem', color: 'var(--text)' }}>{med.name}</strong>
                    <span style={{ fontSize: '0.72rem', padding: '0.15rem 0.5rem', borderRadius: '999px', background: 'rgba(245, 158, 11, 0.14)', color: '#b45309', fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {med.category}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text)' }}><strong>Helps with:</strong> {med.purpose}</p>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--muted)' }}><strong>Guidance:</strong> {med.typicalAdultGuidance}</p>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: '#b45309' }}><strong>Caution:</strong> {med.caution}</p>
                </article>
              ))}
            </div>
          )}

          {assessment.medicationGuidance.filteredOut?.length > 0 && (
            <p style={{ margin: '0 0 0.55rem 0', fontSize: '0.82rem', color: '#b45309' }}>
              <strong>Safety filter applied:</strong> {assessment.medicationGuidance.filteredOut.map((f) => `${f.name} (${f.reason})`).join(' ')}
            </p>
          )}

          <p style={{ margin: 0, fontSize: '0.79rem', color: 'var(--muted)', fontStyle: 'italic' }}>
            {assessment.medicationGuidance.disclaimer}
          </p>
        </div>
      )}

      <p style={{ fontSize: '0.82rem', color: 'var(--muted)', fontStyle: 'italic', margin: 0 }}>
        * Disclaimer: {assessment.disclaimer || 'This AI tool provides educational health guidance and is not a substitute for professional medical diagnosis.'}
      </p>
    </div>
  );
}
