import { useState } from 'react';
import { ChevronDown, ChevronUp, Trash2, CheckSquare, Square, RotateCcw } from 'lucide-react';
import Loader from './Loader.jsx';
import SymptomAssessmentDetails from './SymptomAssessmentDetails.jsx';
import { deleteSymptomHistoryItem, deleteSymptomHistoryBatch } from '../api/api.js';

/**
 * Interactive symptom assessment history list with detail expansion, multi-select, and batch/single deletion.
 */
export default function SymptomHistoryPanel({
  historyList = [],
  loading = false,
  onHistoryChange,
  onReopenCheck = null,
  onToast = () => {}
}) {
  const [expandedIds, setExpandedIds] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmingBatchDelete, setConfirmingBatchDelete] = useState(false);
  const [confirmSingleId, setConfirmSingleId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const allSelected = historyList.length > 0 && selectedIds.length === historyList.length;

  const toggleExpand = (id) => {
    setExpandedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelect = (id) => {
    setConfirmingBatchDelete(false);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    setConfirmingBatchDelete(false);
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(historyList.map((item) => item.id));
    }
  };

  const handleDeleteSingle = async (id) => {
    setDeleting(true);
    try {
      await deleteSymptomHistoryItem(id);
      onHistoryChange((prev) => prev.filter((item) => item.id !== id));
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      setExpandedIds((prev) => prev.filter((item) => item !== id));
      setConfirmSingleId(null);
      onToast('Deleted symptom assessment from history.');
    } catch (err) {
      onToast(err?.response?.data?.message || 'Unable to delete history entry.');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      const res = await deleteSymptomHistoryBatch(selectedIds);
      const removed = new Set(res?.data?.deletedIds?.length ? res.data.deletedIds : selectedIds);
      onHistoryChange((prev) => prev.filter((item) => !removed.has(item.id)));
      setSelectedIds([]);
      setExpandedIds((prev) => prev.filter((id) => !removed.has(id)));
      setConfirmingBatchDelete(false);
      onToast(`Deleted ${removed.size} selected assessment${removed.size === 1 ? '' : 's'}.`);
    } catch (err) {
      onToast(err?.response?.data?.message || 'Unable to delete selected history entries.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}><Loader label="Loading symptom history..." /></div>;
  }

  if (historyList.length === 0) {
    return (
      <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '3rem', background: 'var(--surface)', borderRadius: '16px' }}>
        No past symptom assessments found.
      </p>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Selection & Batch Delete Toolbar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '0.75rem',
        padding: '0.75rem 1rem',
        background: 'var(--surface)',
        borderRadius: '12px',
        border: '1px solid rgba(148, 163, 184, 0.22)'
      }}>
        <button
          type="button"
          onClick={toggleSelectAll}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: 'transparent',
            border: 'none',
            color: 'var(--text)',
            fontWeight: 600,
            fontSize: '0.9rem',
            cursor: 'pointer',
            padding: 0
          }}
        >
          {allSelected ? <CheckSquare size={18} color="var(--primary)" /> : <Square size={18} color="var(--muted)" />}
          <span>{allSelected ? 'Deselect All' : `Select All (${historyList.length})`}</span>
          {selectedIds.length > 0 && (
            <span style={{ color: 'var(--primary)', fontSize: '0.84rem' }}>· {selectedIds.length} selected</span>
          )}
        </button>

        {selectedIds.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            {confirmingBatchDelete ? (
              <>
                <span style={{ fontSize: '0.85rem', color: 'var(--danger)', fontWeight: 600 }}>
                  Delete {selectedIds.length} selected?
                </span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteSelected}
                  style={{
                    padding: '0.4rem 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'var(--danger)',
                    color: '#fff',
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    cursor: 'pointer'
                  }}
                >
                  {deleting ? 'Deleting…' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingBatchDelete(false)}
                  className="step-back-btn"
                  style={{ padding: '0.35rem 0.75rem', fontSize: '0.84rem' }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingBatchDelete(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(218, 68, 83, 0.35)',
                  background: 'rgba(218, 68, 83, 0.1)',
                  color: 'var(--danger)',
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                <Trash2 size={15} /> Delete Selected ({selectedIds.length})
              </button>
            )}
          </div>
        )}
      </div>

      {/* History Cards */}
      {historyList.map((item) => {
        const isExpanded = expandedIds.includes(item.id);
        const isSelected = selectedIds.includes(item.id);
        const assessment = item.ai_assessment || {};
        const patientContext = {
          age: item.demographics?.age,
          gender: item.demographics?.gender,
          ...(item.symptoms || {})
        };
        const formattedDate = item.created_at
          ? `${new Date(item.created_at).toLocaleDateString()} ${new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
          : '';

        return (
          <div
            key={item.id}
            className="symptom-card"
            style={{
              padding: '1.25rem',
              borderRadius: '16px',
              border: isSelected ? '1.5px solid var(--primary)' : '1px solid rgba(148, 163, 184, 0.2)',
              transition: 'border-color 0.15s ease'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem', flex: 1, minWidth: '220px' }}>
                <button
                  type="button"
                  aria-label={isSelected ? 'Deselect assessment' : 'Select assessment'}
                  onClick={() => toggleSelect(item.id)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: '0.15rem 0',
                    cursor: 'pointer',
                    flexShrink: 0
                  }}
                >
                  {isSelected ? <CheckSquare size={20} color="var(--primary)" /> : <Square size={20} color="var(--muted)" />}
                </button>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--primary)', fontSize: '1.1rem' }}>
                    {assessment.possibleConditions?.slice(0, 2).join(' · ') || 'Symptom Assessment'}
                  </h3>
                  <p style={{ margin: '0.35rem 0 0.65rem 0', color: 'var(--text)', fontSize: '0.92rem' }}>
                    <strong>Symptoms:</strong> {item.symptoms?.symptomsList || 'N/A'}
                  </p>
                  <div style={{ display: 'flex', gap: '0.6rem', fontSize: '0.82rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ padding: '0.28rem 0.75rem', background: 'var(--surface-strong)', borderRadius: '20px', fontWeight: 500, border: item.severity_level === 'emergency' ? '1px solid var(--danger)' : '1px solid transparent' }}>
                      Severity: <strong style={{ color: item.severity_level === 'emergency' ? 'var(--danger)' : 'inherit', textTransform: 'capitalize' }}>{item.severity_level || 'moderate'}</strong>
                    </span>
                    <span style={{ padding: '0.28rem 0.75rem', background: 'var(--surface-strong)', borderRadius: '20px', fontWeight: 500 }}>
                      Specialist: <strong>{assessment.suggestedSpecialist || 'General Physician'}</strong>
                    </span>
                    {assessment.confidence && (
                      <span style={{ padding: '0.28rem 0.75rem', background: 'var(--surface-strong)', borderRadius: '20px', fontWeight: 500 }}>
                        Confidence: <strong>{assessment.confidence}</strong>
                      </span>
                    )}
                    {formattedDate && <span style={{ color: 'var(--muted)' }}>{formattedDate}</span>}
                  </div>
                </div>
              </div>

              {/* Card Action Buttons */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => toggleExpand(item.id)}
                  className="step-back-btn"
                  style={{ padding: '0.4rem 0.75rem', fontSize: '0.83rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  {isExpanded ? <><ChevronUp size={15} /> Hide Details</> : <><ChevronDown size={15} /> View Details</>}
                </button>

                {onReopenCheck && (
                  <button
                    type="button"
                    onClick={() => onReopenCheck(item)}
                    className="step-back-btn"
                    title="Load symptoms into a new check"
                    style={{ padding: '0.4rem 0.75rem', fontSize: '0.83rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                  >
                    <RotateCcw size={14} /> Re-check
                  </button>
                )}

                {confirmSingleId === item.id ? (
                  <div style={{ display: 'inline-flex', gap: '0.35rem', alignItems: 'center' }}>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => handleDeleteSingle(item.id)}
                      style={{
                        padding: '0.4rem 0.65rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'var(--danger)',
                        color: '#fff',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {deleting ? '…' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmSingleId(null)}
                      className="step-back-btn"
                      style={{ padding: '0.35rem 0.55rem', fontSize: '0.8rem' }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label="Delete assessment"
                    onClick={() => setConfirmSingleId(item.id)}
                    style={{
                      padding: '0.42rem 0.55rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(218, 68, 83, 0.3)',
                      background: 'rgba(218, 68, 83, 0.08)',
                      color: 'var(--danger)',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center'
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>

            {isExpanded && (
              <div style={{ marginTop: '1.15rem', paddingTop: '1.15rem', borderTop: '1px solid rgba(148, 163, 184, 0.22)' }}>
                <SymptomAssessmentDetails
                  assessment={assessment}
                  patientContext={patientContext}
                  onToast={onToast}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
