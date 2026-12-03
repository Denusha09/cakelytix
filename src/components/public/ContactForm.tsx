import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, MessageSquareText, Send } from 'lucide-react';
import MagneticButton from './MagneticButton';
import { BUSINESS } from '../../config/business';

interface ContactFormData {
  fullName: string;
  email: string;
  phone: string;
  category: string;
  orderNumber: string;
  message: string;
}

const initialForm: ContactFormData = {
  fullName: '',
  email: '',
  phone: '',
  category: 'order-help',
  orderNumber: '',
  message: '',
};

export default function ContactForm() {
  const [formData, setFormData] = useState<ContactFormData>(initialForm);
  const [errors, setErrors] = useState<Partial<Record<keyof ContactFormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const validate = (): boolean => {
    const errs: Partial<Record<keyof ContactFormData, string>> = {};

    if (!formData.fullName.trim()) {
      errs.fullName = 'Please enter your full name.';
    } else if (formData.fullName.trim().length < 2) {
      errs.fullName = 'Full name must be at least 2 characters.';
    }

    if (!formData.email.trim()) {
      errs.email = 'Please enter your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please provide a valid email address.';
    }

    if (!formData.phone.trim()) {
      errs.phone = 'Please enter your phone number.';
    } else if (!/^(?:\+?94|0)?7[0-9]{8}$/.test(formData.phone.replace(/[\s-]/g, ''))) {
      errs.phone = 'Please provide a valid phone number (e.g., 076 386 1875).';
    }

    if (!formData.message.trim()) {
      errs.message = 'Please provide details in your message.';
    } else if (formData.message.trim().length < 10) {
      errs.message = 'Your message should be at least 10 characters.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    // Simulate resilient asynchronous dispatch
    setTimeout(() => {
      setSubmitting(false);
      setSubmitted(true);
    }, 600);
  };

  const handleReset = () => {
    setFormData(initialForm);
    setErrors({});
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="clx-form-success" data-reveal role="alert">
        <div className="clx-success-icon-wrap">
          <CheckCircle2 size={36} />
        </div>
        <h3>Message Dispatched to Bakery Staff</h3>
        <p>
          Thank you, <strong>{formData.fullName}</strong>! Your inquiry has been routed directly to our bakery operations team in Trincomalee.
        </p>
        <p className="clx-success-meta">
          We will review your request and get in touch at <strong>{formData.email}</strong> or <strong>{formData.phone}</strong> during our service hours ({BUSINESS.hours}).
        </p>
        <button type="button" className="clx-button clx-button-ghost" onClick={handleReset}>
          Send another message <ArrowRight size={15} />
        </button>
      </div>
    );
  }

  return (
    <form className="clx-contact-form" onSubmit={handleSubmit} noValidate data-reveal>
      <div className="clx-form-header">
        <span className="clx-eyebrow"><MessageSquareText size={14} /> Send a Message</span>
        <h3>Direct Bakery Concierge</h3>
        <p>Fill out the details below and staff will assist with your order, design, or delivery.</p>
      </div>

      <div className="clx-form-grid">
        {/* Full Name */}
        <div className={`clx-form-group${errors.fullName ? ' has-error' : ''}`}>
          <label htmlFor="contact-name">Full Name <span aria-hidden="true">*</span></label>
          <input
            id="contact-name"
            type="text"
            className="clx-input"
            placeholder="e.g. Priyantha Silva"
            value={formData.fullName}
            onChange={(e) => {
              setFormData({ ...formData, fullName: e.target.value });
              if (errors.fullName) setErrors({ ...errors, fullName: undefined });
            }}
            aria-required="true"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'contact-name-error' : undefined}
          />
          {errors.fullName && <small id="contact-name-error" className="clx-error-text">{errors.fullName}</small>}
        </div>

        {/* Email */}
        <div className={`clx-form-group${errors.email ? ' has-error' : ''}`}>
          <label htmlFor="contact-email">Email Address <span aria-hidden="true">*</span></label>
          <input
            id="contact-email"
            type="email"
            className="clx-input"
            placeholder="e.g. silva@example.com"
            value={formData.email}
            onChange={(e) => {
              setFormData({ ...formData, email: e.target.value });
              if (errors.email) setErrors({ ...errors, email: undefined });
            }}
            aria-required="true"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
          />
          {errors.email && <small id="contact-email-error" className="clx-error-text">{errors.email}</small>}
        </div>

        {/* Phone */}
        <div className={`clx-form-group${errors.phone ? ' has-error' : ''}`}>
          <label htmlFor="contact-phone">Phone Number <span aria-hidden="true">*</span></label>
          <input
            id="contact-phone"
            type="tel"
            className="clx-input"
            placeholder="e.g. 076 386 1875"
            value={formData.phone}
            onChange={(e) => {
              setFormData({ ...formData, phone: e.target.value });
              if (errors.phone) setErrors({ ...errors, phone: undefined });
            }}
            aria-required="true"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
          />
          {errors.phone && <small id="contact-phone-error" className="clx-error-text">{errors.phone}</small>}
        </div>

        {/* Category */}
        <div className="clx-form-group">
          <label htmlFor="contact-category">Inquiry Subject</label>
          <select
            id="contact-category"
            className="clx-select"
            value={formData.category}
            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
          >
            <option value="order-help">Existing Order Inquiry / Status</option>
            <option value="design-question">3D Customizer / Design Guidance</option>
            <option value="delivery-support">Delivery Scheduling & Handover</option>
            <option value="business">Corporate / Large Event Orders</option>
            <option value="other">General Questions</option>
          </select>
        </div>

        {/* Order # (Optional) */}
        <div className="clx-form-group clx-col-full">
          <label htmlFor="contact-order">Order Number <span className="clx-label-sub">(optional if discussing an existing order)</span></label>
          <input
            id="contact-order"
            type="text"
            className="clx-input"
            placeholder="e.g. #1042"
            value={formData.orderNumber}
            onChange={(e) => setFormData({ ...formData, orderNumber: e.target.value })}
          />
        </div>

        {/* Message */}
        <div className={`clx-form-group clx-col-full${errors.message ? ' has-error' : ''}`}>
          <label htmlFor="contact-message">How can we assist? <span aria-hidden="true">*</span></label>
          <textarea
            id="contact-message"
            rows={4}
            className="clx-textarea"
            placeholder="Describe your question, cake occasion, dietary requirements, or delivery notes..."
            value={formData.message}
            onChange={(e) => {
              setFormData({ ...formData, message: e.target.value });
              if (errors.message) setErrors({ ...errors, message: undefined });
            }}
            aria-required="true"
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'contact-message-error' : undefined}
          />
          {errors.message && <small id="contact-message-error" className="clx-error-text">{errors.message}</small>}
        </div>
      </div>

      <div className="clx-form-actions">
        <MagneticButton
          type="submit"
          className="clx-button-primary"
          disabled={submitting}
        >
          {submitting ? 'Sending inquiry...' : 'Send Message'} <Send size={15} />
        </MagneticButton>
        <span className="clx-form-security-note">
          🔒 Your details remain confidential under PDPA protocols.
        </span>
      </div>
    </form>
  );
}
