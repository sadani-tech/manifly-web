import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Bar pinned to the bottom of a modal form. The negative offset matches the
 * modal's padding, which sticky positioning would otherwise leave as a gap.
 */
export function FormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky -bottom-4 z-[1] -mx-4 -mb-4 flex items-center gap-2 border-t border-border/70 bg-card px-4 py-3 sm:-bottom-5 sm:-mx-6 sm:-mb-5 sm:px-6">
      {children}
    </div>
  );
}

/** Cancel and submit, pinned to the bottom of a modal form. */
export function FormActions({
  onCancel,
  submitting = false,
  submitLabel = "Simpan",
  disabled = false,
  leading,
}: {
  onCancel: () => void;
  submitting?: boolean;
  submitLabel?: string;
  disabled?: boolean;
  /** Extra action on the left, such as delete. */
  leading?: React.ReactNode;
}) {
  return (
    <FormFooter>
      {leading}
      <Button variant="outline" onClick={onCancel} disabled={submitting} className="ml-auto">
        Batal
      </Button>
      <Button type="submit" disabled={submitting || disabled}>
        {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {submitLabel}
      </Button>
    </FormFooter>
  );
}
