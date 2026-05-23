export const LEGAL_EFFECTIVE_DATE = '18 April 2026';

export type LegalKind = 'terms' | 'privacy';

export type LegalSection = { title: string; body: string[] };

export type LegalDocumentMeta = {
  kicker: string;
  title: string;
  subtitle: string;
  sections: LegalSection[];
};

export const TERMS_META: LegalDocumentMeta = {
  kicker: 'Legal',
  title: 'Terms & conditions',
  subtitle:
    'These terms govern your use of the Raghav Capital mobile application and related services between lenders and borrowers.',
  sections: [
    {
      title: '1. Agreement to terms',
      body: [
        'By accessing or using Raghav Capital (“the App”), you agree to be bound by these terms. If you do not agree, do not use the App.',
        'We may update these terms from time to time. Continued use after changes constitutes acceptance of the revised terms.',
      ],
    },
    {
      title: '2. Nature of the service',
      body: [
        'The App helps record loan agreements, schedules, payment proofs, and communications between parties. It does not itself transfer money or provide regulated lending, brokerage, or legal advice.',
        'You are responsible for the accuracy of information you enter and for complying with applicable laws in your jurisdiction.',
      ],
    },
    {
      title: '3. Accounts and security',
      body: [
        'You must provide accurate registration information and keep your credentials confidential.',
        'Notify us promptly if you suspect unauthorized access to your account.',
      ],
    },
    {
      title: '4. User conduct',
      body: [
        'Do not use the App for unlawful purposes, harassment, or to upload malicious content.',
        'Respect intellectual property and privacy of other users.',
      ],
    },
    {
      title: '5. Limitation of liability',
      body: [
        'The App is provided “as is” to the fullest extent permitted by law. We are not liable for indirect or consequential losses arising from use of the App.',
        'Nothing in these terms excludes liability that cannot be excluded under applicable law.',
      ],
    },
    {
      title: '6. Contact',
      body: [
        'For questions about these terms, contact your administrator or the support channel shown in the Help section of the App.',
      ],
    },
  ],
};

export const PRIVACY_META: LegalDocumentMeta = {
  kicker: 'Privacy',
  title: 'Privacy policy',
  subtitle:
    'This policy describes how Raghav Capital handles information in the App. A production deployment should be reviewed by legal counsel for your region.',
  sections: [
    {
      title: '1. Information we process',
      body: [
        'We process account details (such as name, phone, email, and address) and loan-related data you or your counterparty submit (amounts, schedules, proofs, remarks).',
        'Device and technical data may be processed as needed to operate and secure the service.',
      ],
    },
    {
      title: '2. How we use information',
      body: [
        'To provide core features: authentication, agreements, payments workflow, reminders, and in-app viewing of documents you upload.',
        'To improve reliability and security, and to comply with legal obligations where applicable.',
      ],
    },
    {
      title: '3. Storage and sharing',
      body: [
        'Data is stored using our configured backend (e.g. Supabase). Files such as proofs may be stored in secure object storage with access controlled by your project policies.',
        'We do not sell your personal information. Data may be shared with service providers strictly as needed to run the App, or when required by law.',
      ],
    },
    {
      title: '4. Retention',
      body: [
        'Retention periods should align with your business and legal requirements. Administrators can define deletion and archival practices in the backend.',
      ],
    },
    {
      title: '5. Your choices',
      body: [
        'You may request access, correction, or deletion of your account data where applicable law provides such rights. Use in-app support or your organization’s process.',
        'Some features (e.g. opening phone or WhatsApp) use the system apps you choose; we do not control those apps’ privacy practices.',
      ],
    },
    {
      title: '6. Children',
      body: [
        'The App is not directed at children. Do not use the App on behalf of a child without appropriate consent where required.',
      ],
    },
    {
      title: '7. Changes',
      body: [
        'We may update this policy. The effective date at the top of this screen will be revised when material changes are published in the App.',
      ],
    },
  ],
};

export function getLegalDocumentMeta(kind: LegalKind): LegalDocumentMeta {
  return kind === 'terms' ? TERMS_META : PRIVACY_META;
}
