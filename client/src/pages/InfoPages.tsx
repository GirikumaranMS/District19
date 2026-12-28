import React from "react";

export function InfoPage({
  eyebrow,
  title,
  sections,
}: {
  eyebrow: string;
  title: string;
  sections: Array<{ heading: string; body: string }>;
}) {
  return (
    <div className="d19-container py-14 max-w-4xl space-y-8">
      <div className="border-b border-white/10 pb-6 space-y-1">
        <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
          {eyebrow}
        </span>
        <h1 className="text-3xl sm:text-4xl font-black uppercase text-white">{title}</h1>
      </div>

      <div className="space-y-6">
        {sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="text-base font-bold uppercase text-white">{sec.heading}</h2>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  return (
    <InfoPage
      eyebrow="DIRECT SUPPORT"
      title="Contact District19"
      sections={[
        {
          heading: "WhatsApp & Phone Care",
          body: "Call +91 94453 77955 or reach us via WhatsApp (Mon–Sat, 10:00 AM – 7:00 PM IST) for order assistance, custom studio specs, and bulk capsule pricing.",
        },
        {
          heading: "Email Support",
          body: "Write to district19official@gmail.com with your order number or artwork inquiry.",
        },
      ]}
    />
  );
}
