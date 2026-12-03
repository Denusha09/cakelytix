import { useState } from 'react';
import { Cake, Check, Edit2, RotateCcw, RotateCw, Save } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface StudioHeaderProps {
  designName: string;
  onDesignNameChange: (name: string) => void;
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'failed';
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSaveDraft: () => void;
  isSaving: boolean;
}

export default function StudioHeader({
  designName,
  onDesignNameChange,
  saveStatus,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSaveDraft,
  isSaving,
}: StudioHeaderProps) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState(designName);

  const handleNameSubmit = () => {
    setIsEditingName(false);
    if (tempName.trim()) {
      onDesignNameChange(tempName.trim());
    } else {
      setTempName(designName);
    }
  };

  return (
    <header className="studio-header-bar">
      {/* Left: Cakelytix Logo */}
      <Link to="/" className="studio-logo-group" title="Back to Cakelytix Home">
        <div className="studio-logo-mark">
          <Cake size={26} strokeWidth={2.2} />
        </div>
        <div className="studio-logo-text">
          <span className="studio-brand-title">Cakelytix</span>
          <span className="studio-brand-tag">DESIGN SWEETER MOMENTS</span>
        </div>
      </Link>

      {/* Center: Design Name Input & Save Status */}
      <div className="studio-header-center">
        <div className="studio-name-input-pill">
          {isEditingName ? (
            <input
              type="text"
              className="studio-name-input"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onBlur={handleNameSubmit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleNameSubmit();
                if (e.key === 'Escape') {
                  setTempName(designName);
                  setIsEditingName(false);
                }
              }}
              autoFocus
              maxLength={60}
            />
          ) : (
            <span
              className="studio-name-input"
              onClick={() => {
                setTempName(designName);
                setIsEditingName(true);
              }}
              style={{ cursor: 'pointer', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title="Click to rename design"
            >
              {designName || 'My Celebration Cake'}
            </span>
          )}
          <button
            type="button"
            className="text-stone-400 hover:text-stone-700 transition"
            onClick={() => {
              if (isEditingName) {
                handleNameSubmit();
              } else {
                setTempName(designName);
                setIsEditingName(true);
              }
            }}
            aria-label="Rename design"
          >
            {isEditingName ? <Check size={14} className="text-emerald-600" /> : <Edit2 size={13} />}
          </button>
        </div>

        {/* Save Status Badge */}
        <div className={`studio-save-badge ${saveStatus}`}>
          <span className="studio-save-dot" />
          <span>
            {saveStatus === 'saved' && 'Saved'}
            {saveStatus === 'saving' && 'Saving…'}
            {saveStatus === 'unsaved' && 'Unsaved'}
            {saveStatus === 'failed' && 'Save failed'}
          </span>
        </div>
      </div>

      {/* Right: Undo, Redo & Save Draft */}
      <div className="studio-header-actions">
        <button
          type="button"
          className="studio-icon-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo last action"
        >
          <RotateCcw size={15} />
          <span>Undo</span>
        </button>
        <button
          type="button"
          className="studio-icon-btn"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo action"
        >
          <RotateCw size={15} />
          <span>Redo</span>
        </button>
        <button
          type="button"
          className="studio-btn-save-draft"
          onClick={onSaveDraft}
          disabled={isSaving}
          title="Save design draft"
        >
          <Save size={16} />
          <span>{isSaving ? 'Saving…' : 'Save draft'}</span>
        </button>
      </div>
    </header>
  );
}
