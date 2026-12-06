import { useState, type DragEvent, type ReactNode } from 'react';

interface Props {
  onFile: (file: File) => void;
  children: ReactNode;
  className?: string;
}

/** Accepts a file dropped anywhere inside it and shows an overlay while dragging. */
export function FileDropTarget({ onFile, children, className }: Props) {
  const [dragging, setDragging] = useState(false);

  const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

  return (
    <div
      className={className}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      }}
      onDragLeave={(e) => {
        // Only clear when leaving the target itself, not when moving between children.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      {children}
      {dragging && <div className="drop-overlay">Drop a tab file to open it</div>}
    </div>
  );
}
