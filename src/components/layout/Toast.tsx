import { Sparkles } from 'lucide-react';

interface ToastProps {
  message: string;
}

export default function Toast({ message }: ToastProps) {
  return (
    <div className="toast">
      <Sparkles color="var(--primary)" size={20} />
      <span>{message}</span>
    </div>
  );
}
