"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { formatIban, type Donation, type OrganizationProfile } from "@/lib/organizations";
import { Icon } from "../icons";

const linkClass = "text-forest underline underline-offset-4 break-all";
const shortLink = (url: string) => url.replace(/^https?:\/\/(www\.)?|\/$/g, "");

const WebLink = ({ href }: { href: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className={linkClass}>
    {shortLink(href)}
  </a>
);

function Facts({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {facts
        .filter(({ value }) => value)
        .map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-soft">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function CopyIban({ iban }: { iban: string }) {
  const t = useTranslations("Organization");
  const [copied, setCopied] = useState(false);
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="font-bold">{formatIban(iban)}</span>
      <button
        type="button"
        onClick={() => {
          navigator.clipboard.writeText(iban).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
        className="text-sm font-medium text-forest underline underline-offset-4"
      >
        {t("copyIban")}
      </button>
      <span role="status" className="text-sm text-soft">
        {copied ? t("copied") : ""}
      </span>
    </span>
  );
}

export function DonationDetails({ donation }: { donation: Donation }) {
  const t = useTranslations("Organization");
  return (
    <div className="space-y-4">
      {donation.info && <p className="break-words whitespace-pre-line">{donation.info}</p>}
      {donation.iban && (
        <Facts
          facts={[
            { label: t("bankName"), value: donation.bankName },
            { label: t("accountHolder"), value: donation.accountHolder },
            { label: t("iban"), value: <CopyIban iban={donation.iban} /> },
          ]}
        />
      )}
      {donation.instructions && (
        <div>
          <h4 className="text-sm text-soft">{t("donationInstructions")}</h4>
          <p className="break-words whitespace-pre-line">{donation.instructions}</p>
        </div>
      )}
    </div>
  );
}

export function OrganizationLogo({ organization, className }: { organization: OrganizationProfile; className: string }) {
  const t = useTranslations("Organization");
  return organization.logoUrl ? (
    // Uploaded photos are already resized, so no further processing is needed.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={organization.logoUrl} alt={t("logoOf", { name: organization.name })} className={`${className} bg-sand object-contain`} />
  ) : (
    <div className={`${className} grid place-items-center bg-sand text-clay`}>
      <Icon name="organizations" />
    </div>
  );
}

export function OrganizationDetails({ organization }: { organization: OrganizationProfile }) {
  const t = useTranslations("Organization");
  const { donation, volunteering, photos } = organization;
  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-5 pr-10 sm:flex-row sm:items-center">
        <OrganizationLogo organization={organization} className="size-32 shrink-0 rounded-2xl" />
        <div className="min-w-0">
          <h2 className="text-3xl font-bold break-words">{organization.name}</h2>
          <p className="mt-1 break-words text-soft">{organization.shortDescription}</p>
        </div>
      </div>

      <p className="break-words whitespace-pre-line">{organization.description}</p>

      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((url, index) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={t("photoOf", { name: organization.name, number: index + 1 })}
                loading="lazy"
                className="aspect-[4/3] w-full rounded-2xl bg-sand object-cover"
              />
            </li>
          ))}
        </ul>
      )}

      <section>
        <h3 className="mb-3 text-xl font-bold">{t("contactTitle")}</h3>
        <Facts
          facts={[
            {
              label: t("email"),
              value: organization.email && (
                <a href={`mailto:${organization.email}`} className={linkClass}>
                  {organization.email}
                </a>
              ),
            },
            {
              label: t("phone"),
              value: organization.phone && (
                <a href={`tel:${organization.phone.replace(/[^\d+]/g, "")}`} className={linkClass}>
                  {organization.phone}
                </a>
              ),
            },
            { label: t("address"), value: organization.address },
            { label: t("website"), value: organization.website && <WebLink href={organization.website} /> },
            { label: "Facebook", value: organization.facebook && <WebLink href={organization.facebook} /> },
            { label: "Instagram", value: organization.instagram && <WebLink href={organization.instagram} /> },
            { label: t("otherLink"), value: organization.otherLink && <WebLink href={organization.otherLink} /> },
          ]}
        />
      </section>

      {volunteering && (
        <section>
          <h3 className="mb-3 text-xl font-bold">{t("volunteerTitle")}</h3>
          <p className="break-words whitespace-pre-line">{volunteering}</p>
        </section>
      )}

      {donation && (
        <section className="rounded-3xl bg-mint p-5 sm:p-6">
          <h3 className="mb-3 text-xl font-bold">{t("donateTitle")}</h3>
          <DonationDetails donation={donation} />
          <p className="mt-4 text-sm">{t("donateNote")}</p>
        </section>
      )}
    </div>
  );
}
