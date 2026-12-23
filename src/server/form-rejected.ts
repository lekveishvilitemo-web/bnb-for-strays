import type { FormError } from "@/lib/forms";

export class FormRejected extends Error {
  constructor(readonly code: FormError) {
    super(code);
  }
}
