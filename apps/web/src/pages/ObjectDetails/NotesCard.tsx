import { ReactElement } from "react";
import { Catalogs, NoteEntry } from "@leda/lib/clients/backend";
import { BibliographyRef, Hint } from "@leda/lib/ui";
import { CatalogCard, Field } from "./CatalogCard";

function renderNoteSourceHint(note: NoteEntry): string {
  const source = note.source;
  const authors = source.authors.join(", ");

  return `${source.title} — ${authors} (${source.year})`;
}

export function NotesCard({
  catalogs,
  className,
}: {
  catalogs: Catalogs;
  className?: string;
}): ReactElement | null {
  const notes = catalogs.notes;
  if (!notes?.length) return null;

  return (
    <CatalogCard title="Notes" className={className}>
      {notes.map((note, i) => (
        <Field
          key={`${note.source.bibcode}-${i}`}
          label={
            <Hint hintContent={renderNoteSourceHint(note)} trigger="child">
              <BibliographyRef code={note.source.bibcode} />
            </Hint>
          }
        >
          <span className="whitespace-pre-wrap">{note.note}</span>
        </Field>
      ))}
    </CatalogCard>
  );
}
