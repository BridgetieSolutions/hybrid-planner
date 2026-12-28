import { SESSION_NAMES } from "../domain/defaults";
import type { Session } from "../domain/types";
export const nameOf = (s: Pick<Session, "title" | "type">) => s.title ?? SESSION_NAMES[s.type];
