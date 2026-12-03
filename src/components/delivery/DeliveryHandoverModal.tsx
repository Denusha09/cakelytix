import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, PackageCheck, ShieldCheck, UserCheck, X } from 'lucide-react';
import { api } from '../../lib/api';

interface DeliveryHandoverModalProps {
  orderId: number;
  cakeName: string;
  customerName: string;
  deliveryAddress: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function DeliveryHandoverModal({
  orderId,
  cakeName,
  customerName,
  deliveryAddress,
  onClose,
  onSuccess,
}: DeliveryHandoverModalProps) {
  const [recipientName, setRecipientName] = useState(customerName || '');
  const [proofNotes, setProofNotes] = useState('Handed over in-person to recipient in pristine condition.');
  const [recipientVerified, setRecipientVerified] = useState(true);
  const [boxIntegrityChecked, setBoxIntegrityChecked] = useState(true);
  const [careGuidanceGiven, setCareGuidanceGiven] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      setError('Please provide the recipient name or signature confirmation.');
      return;
    }
    if (!recipientVerified || !boxIntegrityChecked) {
      setError('Please verify recipient identity and package integrity before handover.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      await api(`/deliveries/${orderId}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          proofSignature: recipientName.trim(),
          proofPhoto: null,
          proofNotes: proofNotes.trim(),
        }),
      });
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete delivery handover.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="handover-modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="handover-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="handover-modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="handover-modal-header">
          <div className="handover-header-title">
            <span className="handover-tag">
              <PackageCheck size={14} /> Final Step · Safe Handover
            </span>
            <h3 id="handover-modal-title">Confirm Delivery for Order #{orderId}</h3>
            <p className="handover-sub">{cakeName}</p>
          </div>
          <button
            type="button"
            className="system-button secondary compact close-handover-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </header>

        {error && (
          <div className="system-alert danger handover-error">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="handover-modal-body">
          <div className="handover-summary-box">
            <div>
              <small>Destination Recipient</small>
              <strong>{customerName}</strong>
            </div>
            <div>
              <small>Delivery Address</small>
              <p>{deliveryAddress}</p>
            </div>
          </div>

          <div className="handover-checklist-card">
            <h4><ShieldCheck size={16} /> Bakery Handover Safety Verification (Appendices CC & EE)</h4>
            <label className="handover-checkbox-label">
              <input
                type="checkbox"
                checked={recipientVerified}
                onChange={(e) => setRecipientVerified(e.target.checked)}
              />
              <span>
                <strong>Verify recipient identity:</strong> Recipient confirms name ({customerName}) or verified representative at the delivery address.
              </span>
            </label>
            <label className="handover-checkbox-label">
              <input
                type="checkbox"
                checked={boxIntegrityChecked}
                onChange={(e) => setBoxIntegrityChecked(e.target.checked)}
              />
              <span>
                <strong>Cake integrity check:</strong> Cake box remains level, intact, and undamaged during transit.
              </span>
            </label>
            <label className="handover-checkbox-label">
              <input
                type="checkbox"
                checked={careGuidanceGiven}
                onChange={(e) => setCareGuidanceGiven(e.target.checked)}
              />
              <span>
                <strong>Customer storage reminder:</strong> Instructed recipient to store in cool conditions / refrigerate before celebration.
              </span>
            </label>
          </div>

          <div className="handover-input-group">
            <label htmlFor="recipient-name-input">
              <UserCheck size={14} /> Recipient Name / Signature Verification:
            </label>
            <input
              id="recipient-name-input"
              type="text"
              className="system-input"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Nimasha Perera (Received in person)"
              required
            />
          </div>

          <div className="handover-input-group">
            <label htmlFor="proof-notes-input">
              Handover / Delivery Proof Notes:
            </label>
            <textarea
              id="proof-notes-input"
              className="system-input handover-textarea"
              rows={2}
              value={proofNotes}
              onChange={(e) => setProofNotes(e.target.value)}
              placeholder="Any notes regarding delivery handover or customer instructions..."
            />
          </div>

          <div className="handover-modal-footer">
            <button
              type="button"
              className="system-button secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="system-button success-btn"
              disabled={submitting || !recipientVerified || !boxIntegrityChecked}
            >
              <CheckCircle2 size={16} />
              {submitting ? 'Confirming Handover…' : 'Confirm Handover & Mark Delivered'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
