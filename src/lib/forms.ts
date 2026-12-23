/** Every reason a public form can be refused. Each one has a translated message. */
export const formErrors = [
  "invalidIdentifier",
  "unknownId",
  "tagTaken",
  "nameRequired",
  "addressRequired",
  "phoneInvalid",
  "websiteInvalid",
  "duplicate",
  "missing",
  "photoRequired",
  "photoInvalid",
  "photoTooLarge",
  "locationRequired",
  "locationOutside",
  "tooMany",
  "spam",
  "invalid",
  "server",
] as const;
export type FormError = (typeof formErrors)[number];
