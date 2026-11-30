document.documentElement.classList.add("js");

const contactForm = document.querySelector(".contact-form");
let contactFormStarted = false;
contactForm?.addEventListener("focusin", () => {
  if (contactFormStarted || typeof window.gtag !== "function") return;
  contactFormStarted = true;
  window.gtag("event", "form_start", { form_name: "contact" });
});
const pendingLeadKey = "portfolio.pendingLead";
contactForm?.addEventListener("submit", () => {
  if (typeof window.gtag !== "function") return;
  const inquiryType = contactForm.elements.intent.value;
  try {
    sessionStorage.setItem(pendingLeadKey, JSON.stringify({ inquiryType, submittedAt: Date.now() }));
  } catch {
    // The native Netlify submission also works when storage is unavailable.
  }
  window.gtag("event", "form_submit", { form_name: "contact", inquiry_type: inquiryType });
});

if (document.querySelector(".thank-you-page")) {
  try {
    const pending = JSON.parse(sessionStorage.getItem(pendingLeadKey));
    sessionStorage.removeItem(pendingLeadKey);
    const navigation = performance.getEntriesByType("navigation")[0];
    const fromContact = document.referrer && new URL(document.referrer).origin === location.origin;
    if (pending && fromContact && navigation?.type === "navigate" && Date.now() - pending.submittedAt < 300_000) {
      window.gtag("event", "generate_lead", { form_name: "contact", inquiry_type: pending.inquiryType });
    }
  } catch {
    // Skip lead tracking when the tab cannot supply a pending submission.
  }
}

const bookingUrl = "https://cal.com/tehseenahmed/30min";

function openBookingDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "booking-dialog";
  dialog.setAttribute("aria-label", "Book a 30-minute call with Tehseen");
  dialog.innerHTML = `
    <div class="booking-tools">
      <a href="${bookingUrl}" target="_blank" rel="noreferrer">Open on Cal.com ↗</a>
      <button type="button" autofocus>Close</button>
    </div>
    <iframe title="Choose a time for a 30-minute call with Tehseen"></iframe>`;
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector("iframe").src = bookingUrl + "/embed";
}

document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href]");
  if (link?.href !== bookingUrl || link.closest("dialog") || event.defaultPrevented ||
      event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
      typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return;
  event.preventDefault();
  openBookingDialog();
});

function ctaType(link) {
  const href = link.getAttribute("href") || "";
  if (href.includes("cal.com")) return "book_call";
  if (href.startsWith("mailto:")) return "email";
  if (href.endsWith(".pdf")) return "resume_download";
  if (href.includes("linkedin.com")) return "linkedin";
  if (href.includes("github.com")) return "github";
  if (href.includes("/work/")) return "case_study";
  if (href.includes("streamwise")) return "streamwise";
  return null;
}

document.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href]");
  if (!link || typeof window.gtag !== "function") return;
  const type = ctaType(link);
  if (!type) return;
  const section = link.closest("section[id], header, footer, aside");
  window.gtag("event", "cta_click", {
    cta_type: type,
    cta_text: link.textContent.trim().slice(0, 60),
    cta_location: section?.id || section?.tagName.toLowerCase() || "page",
    page_path: location.pathname,
  });
});
if (document.body.classList.contains("case-study-page")) {
  document
    .querySelectorAll(
      ".case-section-heading, .case-split > *, .case-card, .case-tech-card, .case-gallery figure, .case-outcome > *",
    )
    .forEach((element) => element.setAttribute("data-reveal", ""));
}

const revealObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-in");
      revealObserver.unobserve(entry.target);
    }
  },
  { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
);
document
  .querySelectorAll("[data-reveal]")
  .forEach((element) => revealObserver.observe(element));
