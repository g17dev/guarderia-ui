import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function MovementCommentSection({ hasComment, children }: { hasComment: boolean; children: ReactNode }) {
  const id = useId();
  const [expanded, setExpanded] = useState(hasComment);

  return <section className="movement-comment" aria-labelledby={`${id}-heading`}>
    <div className="movement-comment-header">
      <h3 id={`${id}-heading`}>Comentario del movimiento</h3>
      <div className="movement-comment-actions">
        {!expanded && hasComment && <span className="movement-comment-added">Comentario agregado</span>}
        <button type="button" className="movement-comment-toggle" aria-expanded={expanded} aria-controls={`${id}-content`}
          onClick={() => setExpanded(value => !value)}>
          {expanded ? "Ocultar" : "Mostrar"}<ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
    <div id={`${id}-content`} className="movement-comment-reveal" data-open={expanded} inert={!expanded} aria-hidden={!expanded}>
      <div className="movement-comment-body">{children}</div>
    </div>
  </section>;
}
