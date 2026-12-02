import { z } from "zod";

/** Format d'import du calendrier (cahier des charges §5.2). */
export const phaseImportSchema = z.object({
  phase_name: z.string().min(1),
  order_index: z.number().int(),
  deadline_at: z.iso.datetime(),
  matches: z
    .array(
      z.object({
        home_team_short: z.string().min(1).max(5),
        away_team_short: z.string().min(1).max(5),
        kickoff_at: z.iso.datetime(),
      }),
    )
    .min(1),
});

export type PhaseImport = z.infer<typeof phaseImportSchema>;
