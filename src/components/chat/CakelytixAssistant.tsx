import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes,
  CheckCircle2,
  Clock3,
  DollarSign,
  ExternalLink,
  Send,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  sendAssistantChat,
  type AssistantMessage,
  type BudgetOptimizationData,
  type OrderTrackingData,
  type ServingCalculationData,
} from '../../lib/assistant';
import { BUSINESS, formatCurrency } from '../../config/business';
import type { CakeDesignV2 } from '../../types/cakeDesign';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) {
    return 'Good morning Sir/Madam, welcome to Cakelytix! 🎂';
  }
  if (hour >= 12 && hour < 17) {
    return 'Good afternoon Sir/Madam, welcome to Cakelytix! 🎂';
  }
  return 'Good evening Sir/Madam, welcome to Cakelytix! 🎂';
}

function createWelcomeMessage(): AssistantMessage {
  const greeting = getTimeGreeting();
  return {
    id: 'greeting-welcome',
    role: 'assistant',
    content: `${greeting}\n\n` +
      `I am your **Master Pastry Concierge & 3D Studio Copilot**. Here are the key services I can assist you with:\n\n` +
      `• 🎨 **3D Studio Sculpting**: Tell me what you're celebrating, and I will generate a custom 3D cake design for you to inspect in our studio.\n` +
      `• 📦 **Live Order Tracking**: Provide your Order # to see live kitchen stages, driver dispatch, and ETA.\n` +
      `• 🍰 **Serving & Tier Calculator**: Tell me your guest count, and I will compute recommended diameters, tiers, and weight.\n` +
      `• 🍓 **Flavor Sommelier & Dietary Advice**: Inquire about flavor pairings and eggless/nut-free/gluten-free recipes.\n` +
      `• 💰 **Budget Optimizer**: Tell me your target budget in LKR to find the ideal celebration cake.`,
    timestamp: new Date().toISOString(),
  };
}

const QUICK_PROMPT_PILLS = [
  { label: '🎨 Design a 2-tier wedding cake', prompt: 'Design a 2-tier gold and ivory wedding cake' },
  { label: '📦 Track Order #1', prompt: 'Track Order #1' },
  { label: '🍰 Serving calculator for 40 guests', prompt: 'Serving calculator for 40 guests' },
  { label: '💰 Design under LKR 8,000', prompt: 'Suggest a cake design under LKR 8,000' },
  { label: '🧁 Flavor sommelier & dietary', prompt: 'What fillings pair with red velvet and what are your eggless options?' },
];

function formatMarkdownText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, index) => {
    // Bullet item
    const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-');
    const cleanLine = isBullet ? line.trim().replace(/^[•-]\s*/, '') : line;

    // Parse bold text
    const parts = cleanLine.split(/(\*\*.*?\*\*)/g);
    const renderedParts = parts.map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
      }
      return part;
    });

    if (isBullet) {
      return (
        <li key={index} className="chat-markdown-bullet">
          {renderedParts}
        </li>
      );
    }

    if (!line.trim()) {
      return <div key={index} className="chat-markdown-spacer" />;
    }

    return (
      <p key={index} className="chat-markdown-paragraph">
        {renderedParts}
      </p>
    );
  });
}

export default function CakelytixAssistant() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [createWelcomeMessage()]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [appliedDesignToast, setAppliedDesignToast] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
      // If user hasn't messaged yet, refresh greeting with current hour
      setMessages((prev) => {
        if (prev.length === 1 && prev[0].id === 'greeting-welcome') {
          return [createWelcomeMessage()];
        }
        return prev;
      });
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  const handleApplyTo3D = (design: CakeDesignV2) => {
    // 1. Dispatch custom event so an active 3D Studio page updates in real time
    window.dispatchEvent(new CustomEvent('apply-cake-design', { detail: design }));

    setAppliedDesignToast(`Applied "${design.name}" to 3D Canvas!`);
    setTimeout(() => setAppliedDesignToast(null), 4000);

    // 2. If not already on /studio or /customizer, navigate there with pre-loaded state
    if (location.pathname !== '/studio' && location.pathname !== '/customizer' && location.pathname !== '/customer/design-studio') {
      navigate('/studio', { state: { design } });
    }
  };

  const sendMessage = async (userPrompt: string) => {
    const trimmed = userPrompt.trim();
    if (!trimmed || sending) return;

    setError('');
    const userMsg: AssistantMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const history = nextMessages
        .filter((m) => m.id !== 'greeting-welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await sendAssistantChat(trimmed, history);

      const isFarewell = /\b(thank|thanks|bye|goodbye|cya|cheers|farewell|see you|good night|have a nice day)\b/i.test(trimmed);
      let replyContent = res.reply;
      if (isFarewell && !replyContent.includes('extraordinary for your celebration')) {
        replyContent += `\n\nThank you for visiting Cakelytix! We look forward to baking something extraordinary for your celebration. ✨`;
      }

      const assistantMsg: AssistantMessage = {
        id: `msg-${Date.now()}-reply`,
        role: 'assistant',
        content: replyContent,
        suggestedDesign: res.suggestedDesign,
        toolAction: res.toolAction,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not contact assistant. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  // Renderers for Specialized Copilot Action Cards
  const renderPromptTo3DCard = (design: CakeDesignV2) => {
    const primaryTier = design.tiers[0];
    return (
      <div className="copilot-action-card prompt-to-3d-card">
        <div className="copilot-card-head">
          <div className="copilot-card-title">
            <Sparkles size={16} className="text-terracotta" />
            <div>
              <strong>{design.name}</strong>
              <span className="copilot-card-sub">
                {design.occasion?.toUpperCase() || 'CUSTOM'} · {design.tiers.length}-Tier (~{design.weightKg || 1.5} kg)
              </span>
            </div>
          </div>
          <span className="copilot-badge-pill">3D Ready</span>
        </div>

        <div className="copilot-design-spec-grid">
          <div className="copilot-spec-item">
            <span className="spec-label">Structure</span>
            <span className="spec-value">
              {design.tiers.map((t) => `${t.diameter}" ${t.shape}`).join(' + ')}
            </span>
          </div>
          <div className="copilot-spec-item">
            <span className="spec-label">Flavor & Filling</span>
            <span className="spec-value">
              {primaryTier?.spongeFlavorId} / {primaryTier?.fillingId}
            </span>
          </div>
          <div className="copilot-spec-item">
            <span className="spec-label">Icing Finish</span>
            <span className="spec-value">
              <span
                className="color-swatch-dot"
                style={{ backgroundColor: primaryTier?.frosting.color || '#fff7ed' }}
              />
              {primaryTier?.frosting.typeId} ({primaryTier?.frosting.textureId})
            </span>
          </div>
        </div>

        <button
          type="button"
          className="copilot-apply-btn"
          onClick={() => handleApplyTo3D(design)}
        >
          <Boxes size={15} /> Apply to 3D Canvas
        </button>
      </div>
    );
  };

  const renderOrderStatusCard = (orderData: OrderTrackingData) => {
    if (!orderData.found) return null;

    const stages = [
      { label: 'Baking', done: orderData.kitchenStages?.stage1Baking },
      { label: 'Crumb-Coating', done: orderData.kitchenStages?.stage2CrumbCoating },
      { label: 'Detailing', done: orderData.kitchenStages?.stage3Decorating },
      { label: 'In Transit', done: orderData.deliveryStatus === 'OUT_FOR_DELIVERY' || orderData.deliveryStatus === 'NEAR_CUSTOMER' },
      { label: 'Delivered', done: orderData.deliveryStatus === 'DELIVERED' || orderData.orderStatus === 'Completed' },
    ];

    return (
      <div className="copilot-action-card order-tracking-card">
        <div className="copilot-card-head">
          <div className="copilot-card-title">
            <Truck size={16} className="text-terracotta" />
            <div>
              <strong>Order #{orderData.orderId}</strong>
              <span className="copilot-card-sub">{orderData.cakeName}</span>
            </div>
          </div>
          <span className="copilot-stage-badge pulse-dot-wrapper">
            <span className="pulse-dot" /> {orderData.stageName || orderData.orderStatus}
          </span>
        </div>

        {/* Stepper Progress Bar */}
        <div className="order-stepper-strip">
          {stages.map((st, sIdx) => {
            const isCompletedOrActive = st.done || (orderData.stageIndex !== undefined && orderData.stageIndex >= sIdx + 1);
            return (
              <div key={st.label} className={`stepper-node ${isCompletedOrActive ? 'completed' : ''}`}>
                <div className="stepper-dot" />
                <span className="stepper-label">{st.label}</span>
              </div>
            );
          })}
        </div>

        <div className="copilot-tracking-details">
          <div>
            <Clock3 size={13} />
            <span>
              {orderData.etaMinutes
                ? `ETA: ~${orderData.etaMinutes} mins`
                : orderData.estimatedDeliveryTime
                ? `Est: ${new Date(orderData.estimatedDeliveryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                : 'Live Logistics Active'}
            </span>
          </div>
          <div>
            <strong>{formatCurrency(Number(orderData.amount || 0))}</strong>
          </div>
        </div>

        <button
          type="button"
          className="copilot-track-btn"
          onClick={() => {
            navigate(`/delivery-tracking?orderId=${orderData.orderId}`);
            setOpen(false);
          }}
        >
          <ExternalLink size={14} /> Open Live GPS Tracking Map
        </button>
      </div>
    );
  };

  const renderServingCard = (data: ServingCalculationData) => (
    <div className="copilot-action-card serving-calc-card">
      <div className="copilot-card-head">
        <div className="copilot-card-title">
          <Users size={16} className="text-terracotta" />
          <div>
            <strong>Serving Calculation ({data.guests} Guests)</strong>
            <span className="copilot-card-sub">{data.diameterDesc}</span>
          </div>
        </div>
        <span className="copilot-badge-pill">~{data.weightKg} kg</span>
      </div>
      <div className="serving-portions-row">
        <div className="portion-chip">
          <strong>{data.dessertPortions}</strong>
          <span>Dessert Portions (2"×2")</span>
        </div>
        <div className="portion-chip">
          <strong>{data.coffeePortions}</strong>
          <span>Coffee Portions (1"×2")</span>
        </div>
      </div>
    </div>
  );

  const renderBudgetCard = (data: BudgetOptimizationData) => (
    <div className="copilot-action-card budget-card">
      <div className="copilot-card-head">
        <div className="copilot-card-title">
          <DollarSign size={16} className="text-terracotta" />
          <div>
            <strong>Budget Allocation</strong>
            <span className="copilot-card-sub">Target: {BUSINESS.currency} {data.budget.toLocaleString()}</span>
          </div>
        </div>
        <span className="copilot-badge-pill">
          Est: {BUSINESS.currency} {data.estimatedTotal.toLocaleString()}
        </span>
      </div>
      <div className="budget-progress-bar">
        <div
          className="budget-progress-fill"
          style={{ width: `${Math.min(100, Math.round((data.estimatedTotal / data.budget) * 100))}%` }}
        />
      </div>
      <span className="budget-headroom-text">
        Leaves ~{BUSINESS.currency} {Math.max(0, data.budget - data.estimatedTotal).toLocaleString()} headroom for custom edible toppers
      </span>
    </div>
  );

  return (
    <div className="chat-widget">
      {appliedDesignToast && (
        <div className="assistant-applied-toast">
          <CheckCircle2 size={16} />
          <span>{appliedDesignToast}</span>
        </div>
      )}

      {open && (
        <div className="chat-panel copilot-panel" role="dialog" aria-label="Cakelytix Pastry Copilot">
          {/* Header */}
          <div className="chat-panel-head copilot-head">
            <div className="copilot-head-left">
              <div className="copilot-avatar">
                <Sparkles size={18} />
              </div>
              <div>
                <strong>{BUSINESS.name} Pastry Copilot</strong>
                <span className="copilot-status-line">
                  <span className="copilot-status-pulse" /> AI Bakery Concierge & 3D Copilot
                </span>
              </div>
            </div>
            <button
              type="button"
              className="copilot-close-btn"
              onClick={() => setOpen(false)}
              aria-label="Close copilot"
            >
              <X size={18} />
            </button>
          </div>

          {/* Message Stream */}
          <div className="chat-messages copilot-messages" ref={scrollRef}>
            {messages.map((message) => (
              <div key={message.id} className={`chat-bubble ${message.role}`}>
                <div className="chat-bubble-content">
                  {formatMarkdownText(message.content)}
                </div>

                {/* Copilot Action Cards */}
                {message.suggestedDesign && renderPromptTo3DCard(message.suggestedDesign)}

                {message.toolAction?.type === 'orderTracking' &&
                  renderOrderStatusCard(message.toolAction.data as OrderTrackingData)}

                {message.toolAction?.type === 'servingCalculation' &&
                  renderServingCard(message.toolAction.data as ServingCalculationData)}

                {message.toolAction?.type === 'budgetOptimization' &&
                  renderBudgetCard(message.toolAction.data as BudgetOptimizationData)}

                {message.toolAction?.type === 'flavorSommelier' && (
                  <div className="copilot-dietary-strip">
                    <span className="dietary-badge">
                      <ShieldCheck size={12} /> Eggless Certified
                    </span>
                    <span className="dietary-badge">
                      <ShieldCheck size={12} /> Gluten-Free Safe
                    </span>
                    <span className="dietary-badge">
                      <ShieldCheck size={12} /> Nut-Free Bay
                    </span>
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="chat-bubble assistant chat-typing copilot-typing">
                <span className="typing-label">Formulating recipe & 3D geometry</span>
                <div className="typing-dots">
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            )}
          </div>

          {error && <div className="chat-error">{error}</div>}

          {/* Quick-Prompt Suggestions Carousel */}
          <div className="copilot-quick-pills">
            {QUICK_PROMPT_PILLS.map((pill) => (
              <button
                key={pill.label}
                type="button"
                className="copilot-pill-btn"
                disabled={sending}
                onClick={() => sendMessage(pill.prompt)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Input Row */}
          <form className="chat-input-row copilot-input-row" onSubmit={handleSubmit}>
            <input
              className="system-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask pastry advice, track order, or request a 3D cake design…"
              maxLength={1000}
              disabled={sending}
            />
            <button
              type="submit"
              className="system-button primary copilot-send-btn"
              disabled={sending || !input.trim()}
              aria-label="Send to copilot"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        className="chat-toggle copilot-toggle"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Close Cakelytix Copilot' : 'Open Cakelytix Copilot'}
      >
        {open ? <X size={22} /> : <Sparkles size={22} />}
        {!open && <span className="copilot-notification-dot" />}
      </button>
    </div>
  );
}
