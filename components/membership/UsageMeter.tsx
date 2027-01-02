import { ProgressBar } from "@/components/shared/ProgressBar";
import { capabilityLabel, capabilityValue } from "@/lib/membership";

/** How much of one plan limit is used. A negative limit means no limit. */
export function UsageMeter({
  capability,
  used,
  limit,
}: {
  capability: string;
  used: number;
  limit: number;
}) {
  const label = capabilityLabel(capability);
  const ratio = limit > 0 ? used / limit : 0;
  const included = capability === "ai.assistant";
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-0.5 font-bold tabular-nums">
        {included ? (
          capabilityValue(capability, limit)
        ) : (
          <>
            {capabilityValue(capability, used)}{" "}
            <span className="text-sm font-normal text-muted-foreground">
              {limit < 0 ? "· tanpa batas" : `dari ${capabilityValue(capability, limit)}`}
            </span>
          </>
        )}
      </p>
      {limit > 0 && !included ? (
        <ProgressBar
          ratio={ratio}
          status={ratio >= 1 ? "over" : ratio >= 0.8 ? "warning" : "safe"}
          label={`${label} terpakai`}
          className="mt-2"
        />
      ) : null}
    </div>
  );
}
