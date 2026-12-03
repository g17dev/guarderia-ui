import { useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown, Pencil, Plus } from "lucide-react";
import { Button } from "../../components/ui/button";
import { belongingCatalog, type EntryBelonging, type PersonalCategory } from "./belongings";
import { toPersonalBelonging, interpretPersonalBelonging, samePersonalBelonging, type PersonalBelongingCorrection } from "./personalBelongings";
import { getPersonalCategory, personalBelongingCatalog } from "./personalBelongingCatalog";
import { mentionsMedication } from "./personalBelongingText";

const cardId = (item: EntryBelonging) => item.custom?.id ?? `${item.label}:${item.details}`;

export function AdditionalBelongings({ articles, items, onChange, disabled, renderArticle, renderIcon }: {
  articles: readonly typeof belongingCatalog[number][]; items: EntryBelonging[]; onChange: (items: EntryBelonging[]) => void;
  disabled: boolean; renderArticle: (article: typeof belongingCatalog[number]) => ReactNode; renderIcon: (item: EntryBelonging) => ReactNode;
}) {
  const [view, setView] = useState({ items, cards: items.filter(item => item.kind === "custom") });
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const contentId = useId();
  const [description, setDescription] = useState("");
  const [correction, setCorrection] = useState<PersonalBelongingCorrection | null>(null);
  const [editing, setEditing] = useState(false);
  const correctionId = useId();

  const input = useRef<HTMLInputElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const restoreAddFocus = useRef(false);
  if (view.items !== items) {
    const active = items.filter(item => item.kind === "custom");
    setView({ items, cards: [...view.cards.map(item => active.find(next => cardId(next) === cardId(item)) ?? item),
      ...active.filter(item => !view.cards.some(previous => cardId(previous) === cardId(item)))] });
  }
  useLayoutEffect(() => {
    if (creating) input.current?.focus();
    else if (restoreAddFocus.current) {
      addButton.current?.focus({ preventScroll: true });
      restoreAddFocus.current = false;
    }
  }, [creating]);
  const interpretation = useMemo(() => interpretPersonalBelonging(description), [description]);
  const specialHandling = interpretation.handling === "medication" || !!correction && mentionsMedication(correction.label + " " + correction.details);
  const candidate = specialHandling ? undefined : toPersonalBelonging(interpretation, "preview", correction ?? undefined);
  const manuallyEdited = !!correction && (correction.label !== interpretation.label || correction.details !== interpretation.details
    || correction.quantity !== interpretation.quantity || correction.category !== interpretation.category);
  const duplicate = candidate && items.find(item => samePersonalBelonging(item, candidate));
  const valid = !!description.trim() && !!candidate?.label && candidate.label.length <= 80 && candidate.details.length <= 240
    && Number.isInteger(candidate.quantity) && candidate.quantity >= 1 && candidate.quantity <= 99;
  function add() {
    if (disabled || !valid || !candidate || (duplicate && duplicate.quantity + candidate.quantity > 99)) return;
    const cached = view.cards.find(item => samePersonalBelonging(item, candidate));
    const added = { ...candidate, custom: { ...candidate.custom!, id: duplicate?.custom?.id ?? cached?.custom?.id ?? crypto.randomUUID() } };
    if (duplicate) onChange(items.map(item => item === duplicate ? { ...item, quantity: item.quantity + candidate.quantity } : item));
    else {
      setView(previous => ({ ...previous, cards: [...previous.cards.filter(item => cardId(item) !== cardId(added)), added] }));
      onChange([...items, added]);
    }
    setCreating(false);

  }
  const lastCardIndex = articles.length + view.cards.length;
  const exitDelay = (index: number) => Math.min((lastCardIndex - index) * 30, 180);
  const cascadeCard = (key: string, index: number, card: ReactNode) => <div key={key} className="belonging-additional-card-slot"
    style={{ "--card-enter-delay": `${Math.min(index * 45, 225)}ms`, "--card-exit-delay": `${exitDelay(index)}ms` } as CSSProperties}>
    {card}
  </div>;
  const cards = <div className="belonging-shortcuts belonging-frequent-grid">
      {articles.map((article, index) => cascadeCard(article.kind, index, renderArticle(article)))}
      {view.cards.map((item, index) => {
        const active = items.find(value => value.kind === "custom" && cardId(value) === cardId(item));
        return cascadeCard(`personal:${cardId(item)}`, articles.length + index,
          <Button type="button" size="operational" variant="outline"
          className="belonging-frequent-card belonging-personal-card" data-personal-id={cardId(item)}
          data-has-details={!!item.details} title={`${item.label}${item.details ? ` · ${item.details}` : ""}`} aria-label={`${item.label}${item.details ? ` · ${item.details}` : ""}`}
          aria-pressed={!!active} disabled={disabled} onClick={() => onChange(active
            ? items.filter(value => value !== active) : [...items, item])}>
          {renderIcon(item)}<span><span className="belonging-personal-label">{item.label}</span>{item.details && <small className="belonging-personal-details">{item.details}</small>}</span>
          <Check className="belonging-card-check" size={16} aria-hidden="true" />
          </Button>);
      })}
      {cascadeCard("add-personal", lastCardIndex, <Button ref={addButton} type="button" variant="outline" size="operational" className="belonging-frequent-card belonging-add-personal"
        disabled={disabled} onClick={() => {
          restoreAddFocus.current = true;
          setDescription(""); setCorrection(null); setEditing(false); setCreating(true);
        }}><Plus aria-hidden="true" /><span>Agregar uno nuevo</span></Button>)}
    </div>;

  const form = <form className="belonging-personal-form" onSubmit={event => { event.preventDefault(); if (open && creating) add(); }}>
      <label>Nuevo artículo<input ref={input} maxLength={80} disabled={disabled} value={description}
        placeholder="Ej. Gorra azul" onChange={event => { setDescription(event.target.value); setCorrection(null); setEditing(false); }} /></label>
      {description.trim() && candidate && <div className="belonging-personal-preview">
        {renderIcon(candidate)}<div><strong>{candidate.label || "Nombre del artículo"}</strong>{candidate.details && <p>{candidate.details}</p>}
          <div className="belonging-personal-preview-meta"><small>Cantidad: {candidate.quantity}</small>
            {manuallyEdited ? <span className="belonging-personal-recognition">Editado</span>
              : interpretation.recognized && <span className="belonging-personal-recognition"><Check size={12} aria-hidden="true" />Reconocido</span>}
          </div>
        </div>
      </div>}
      {description.trim() && candidate && <Button type="button" variant="ghost" size="operational" className="belonging-personal-edit"
        disabled={disabled} aria-expanded={editing} aria-controls={correctionId} onClick={() => {
          if (!correction) setCorrection({ label: candidate.label, details: candidate.details, quantity: candidate.quantity, category: candidate.custom?.category, returnable: candidate.returnable });
          setEditing(value => !value);
        }}><Pencil size={15} aria-hidden="true" />{editing ? "Ocultar edición" : "Editar detalles"}</Button>}
      <div id={correctionId} className="belonging-personal-correction" hidden={!editing}>
        {correction && <>
        <label>Nombre<input maxLength={80} disabled={disabled} value={correction.label} onChange={event => setCorrection({ ...correction, label: event.target.value })} /></label>
        <label>Detalles (opcional)<input maxLength={240} disabled={disabled} value={correction.details} onChange={event => setCorrection({ ...correction, details: event.target.value })} /></label>
        <label>Cantidad<input type="number" min={1} max={99} step={1} disabled={disabled} value={correction.quantity ?? 1} onChange={event => setCorrection({ ...correction, quantity: Number(event.target.value) })} /></label>
        <label>Categoría<select aria-label="Categoría" disabled={disabled} value={correction.category ?? "generic"} onChange={event => {
          const category = event.target.value as PersonalCategory;
          setCorrection({ ...correction, category, returnable: getPersonalCategory(category).returnable });
        }}>{personalBelongingCatalog.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        </>}
      </div>
      {(specialHandling || interpretation.message && !(manuallyEdited && correction?.category !== "generic")) && <p className="belonging-personal-feedback" role="status">{specialHandling ? "Requiere manejo especial. Utiliza el procedimiento de medicamentos de la guardería; no se registrará como pertenencia ordinaria." : interpretation.message}</p>}
      {candidate && (!Number.isInteger(candidate.quantity) || candidate.quantity < 1 || candidate.quantity > 99) && <p className="belonging-personal-feedback" role="status">La cantidad debe estar entre 1 y 99. Puedes corregirla antes de agregar.</p>}
      {duplicate && candidate && <p className="belonging-personal-duplicate" role="status">{duplicate.quantity + candidate.quantity > 99 ? "La cantidad total no puede superar 99." : `Ya está seleccionado (cantidad ${duplicate.quantity}). Se sumarán ${candidate.quantity}.`}</p>}
      <div className="belonging-personal-form-actions">
        <Button type="button" variant="ghost" size="operational" onClick={() => setCreating(false)}>Cancelar</Button>
        <Button type="submit" variant="secondary" size="operational" disabled={disabled || !valid || !!duplicate && duplicate.quantity + (candidate?.quantity ?? 0) > 99}>{duplicate ? `Sumar ${candidate?.quantity ?? 1} a la cantidad` : interpretation.recognitionStatus === "ambiguous" && !manuallyEdited ? "Agregar como personalizado" : "Agregar artículo"}</Button>
      </div>
    </form>;

  return <div className="belonging-more belonging-additional">
    <button type="button" className="belonging-additional-toggle" aria-controls={contentId} aria-expanded={open} onClick={event => {
      if (open && event.currentTarget.nextElementSibling?.contains(document.activeElement)) {
        event.currentTarget.focus({ preventScroll: true });
      }
      setOpen(value => !value);
    }}>
      Otros artículos <ChevronDown size={16} aria-hidden="true" />
    </button>
    <div id={contentId} className="belonging-additional-reveal belonging-additional-disclosure" data-active={open} data-creating={creating}
      style={{ "--cascade-exit-delay": `${exitDelay(0)}ms` } as CSSProperties} inert={!open}>
      <div className="belonging-additional-clip">
        <div className="belonging-additional-reveal" data-active={creating} inert={!creating}>
          <div className="belonging-additional-clip belonging-additional-pane">{form}</div>
        </div>
        <div className="belonging-additional-reveal" data-active={!creating} inert={creating}>
          <div className="belonging-additional-clip belonging-additional-pane">
            {cards}
          </div>
        </div>
      </div>
    </div>
  </div>;
}
