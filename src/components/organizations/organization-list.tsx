"use client";

import { useState } from "react";
import type { OrganizationProfile } from "@/lib/organizations";
import { Modal } from "../modal";
import { OrganizationDetails, OrganizationLogo } from "./organization-details";

export function OrganizationList({ organizations }: { organizations: OrganizationProfile[] }) {
  const [open, setOpen] = useState<OrganizationProfile | null>(null);
  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {organizations.map((organization) => (
          <li
            key={organization.id}
            className="relative rounded-3xl border border-line bg-paper p-5 transition-shadow focus-within:shadow-lg hover:shadow-lg"
          >
            <OrganizationLogo organization={organization} className="h-36 w-full rounded-2xl" />
            <h2 className="mt-4 text-xl font-bold break-words">
              <button
                type="button"
                onClick={() => setOpen(organization)}
                className="text-left after:absolute after:inset-0 after:rounded-3xl"
              >
                {organization.name}
              </button>
            </h2>
            <p className="mt-2 break-words text-soft">{organization.shortDescription}</p>
          </li>
        ))}
      </ul>
      {open && (
        <Modal label={open.name} onClose={() => setOpen(null)}>
          <OrganizationDetails organization={open} />
        </Modal>
      )}
    </>
  );
}
