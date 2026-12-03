import React from 'react';
import { Check } from 'lucide-react';

export type StudioStage = 1 | 2 | 3 | 4;

export interface StudioProgressProps {
  currentStage: StudioStage;
  onSelectStage: (stage: StudioStage) => void;
  hasTiers: boolean;
  hasFlavours: boolean;
  isValidForReview: boolean;
}

const STAGES = [
  { id: 1 as StudioStage, label: 'Build Cake' },
  { id: 2 as StudioStage, label: 'Flavours & Toppings' },
  { id: 3 as StudioStage, label: 'Decorate & Add Text' },
  { id: 4 as StudioStage, label: 'Review & Generate' },
];

export default function StudioProgress({
  currentStage,
  onSelectStage,
  hasTiers,
  hasFlavours,
  isValidForReview,
}: StudioProgressProps) {
  const isStageUnlocked = (stageId: StudioStage) => {
    if (stageId === 1) return true;
    if (stageId === 2) return hasTiers;
    if (stageId === 3) return hasTiers;
    if (stageId === 4) return hasTiers && hasFlavours && isValidForReview;
    return false;
  };

  return (
    <nav className="studio-progress-nav" aria-label="Cake design stages">
      <div className="studio-stepper-track">
        {STAGES.map((stage, idx) => {
          const isActive = currentStage === stage.id;
          const isCompleted = currentStage > stage.id;
          const unlocked = isStageUnlocked(stage.id);

          return (
            <React.Fragment key={stage.id}>
              {idx > 0 && <div className="studio-step-divider" />}
              <button
                type="button"
                className={`studio-step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                onClick={() => unlocked && onSelectStage(stage.id)}
                disabled={!unlocked}
                aria-current={isActive ? 'step' : undefined}
                title={unlocked ? `Go to ${stage.label}` : 'Complete earlier steps to unlock'}
              >
                <span className="studio-step-bubble">
                  {isCompleted ? <Check size={14} strokeWidth={2.5} /> : stage.id}
                </span>
                <span>{stage.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </nav>
  );
}
