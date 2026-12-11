document.documentElement.classList.add("js");

const contactForm = document.querySelector(".contact-form");
let contactFormStarted = false;
contactForm?.addEventListener("focusin", () => {
  if (contactFormStarted || typeof window.gtag !== "function") return;
  contactFormStarted = true;
  window.gtag("event", "form_start", { form_name: "contact" });
});
const pendingLeadKey = "portfolio.pendingLead";
function recordSubmission() {
  const inquiryType = contactForm.elements.intent.value;
  try {
    sessionStorage.setItem(pendingLeadKey, JSON.stringify({ inquiryType, submittedAt: Date.now() }));
  } catch {
    // The native Netlify submission also works when storage is unavailable.
  }
  if (typeof window.gtag === "function")
    window.gtag("event", "form_submit", { form_name: "contact", inquiry_type: inquiryType });
}

let contactFormSending = false;
contactForm?.addEventListener("submit", async (event) => {
  recordSubmission();
  // Without fetch, the browser falls back to the native Netlify POST.
  if (typeof window.fetch !== "function" || typeof URLSearchParams !== "function") return;
  event.preventDefault();
  if (contactFormSending) return;

  const status = contactForm.querySelector(".form-status");
  const button = contactForm.querySelector('button[type="submit"]');
  const buttonLabel = button.textContent;
  contactFormSending = true;
  button.setAttribute("aria-disabled", "true");
  button.textContent = "Sending…";
  status.removeAttribute("data-state");
  status.textContent = "Sending your message…";

  try {
    const response = await fetch(contactForm.getAttribute("action") || "/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(new FormData(contactForm)).toString(),
    });
    if (!response.ok) throw new Error(`Form submission failed with ${response.status}`);
    status.textContent = "Message sent. Taking you to the confirmation page…";
    window.location.assign(contactForm.getAttribute("action") || "/thank-you");
  } catch {
    status.dataset.state = "error";
    status.innerHTML =
      'Your message didn’t send. Your text is still here, so you can try again, or email <a href="mailto:tehseen.siddiq@gmail.com">tehseen.siddiq@gmail.com</a>.';
    button.textContent = "Try again";
    button.removeAttribute("aria-disabled");
    contactFormSending = false;
    if (typeof window.gtag === "function")
      window.gtag("event", "form_error", { form_name: "contact" });
    return;
  }
  button.textContent = buttonLabel;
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
  const existing = document.querySelector(".booking-dialog");
  if (existing) {
    existing.showModal();
    return;
  }

  const dialog = document.createElement("dialog");
  dialog.className = "booking-dialog";
  dialog.setAttribute("aria-label", "Book a free 30-minute call with Tehseen");
  dialog.innerHTML = `
    <div class="booking-tools">
      <a href="${bookingUrl}" target="_blank" rel="noreferrer">Open calendar in a new tab ↗</a>
      <button type="button" aria-label="Close booking calendar" autofocus><span aria-hidden="true">×</span></button>
    </div>
    <div id="booking-calendar"><p role="status">Loading available times…</p></div>`;
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  // Cal's embed script consumes this queue when it finishes loading.
  const cal = window.Cal = function () { cal.q.push(arguments); };
  cal.q = [];
  cal.ns = {};
  cal("init", { origin: "https://app.cal.com" });
  cal("inline", { elementOrSelector: "#booking-calendar", calLink: "tehseenahmed/30min",
    config: { layout: "month_view", theme: "light" } });

  // Measure completed bookings separately from opening the dialog.
  cal("on", {
    action: "bookingSuccessful",
    callback: () => {
      if (typeof window.gtag === "function")
        window.gtag("event", "booking_complete", { booking_type: "30min", page_path: location.pathname });
    },
  });

  const script = document.createElement("script");
  script.src = "https://app.cal.com/embed/embed.js";
  const status = dialog.querySelector('[role="status"]');
  const calendar = dialog.querySelector("#booking-calendar");
  const showFallback = (message) => {
    status.className = "booking-fallback";
    status.innerHTML = `${message} <a href="${bookingUrl}" target="_blank" rel="noreferrer">Open the calendar on Cal.com ↗</a>`;
    if (!status.isConnected) calendar.prepend(status);
  };
  // If the embed loads but never renders a calendar, offer the direct link.
  const renderTimeout = setTimeout(() => {
    if (!calendar.querySelector("iframe, cal-inline")) showFallback("The calendar is taking longer than usual.");
  }, 12000);
  script.addEventListener("load", () => {
    status.textContent = "Loading available times…";
    const markRendered = () => {
      if (!calendar.querySelector("iframe, cal-inline")) return false;
      clearTimeout(renderTimeout);
      status.remove();
      observer.disconnect();
      return true;
    };
    const observer = new MutationObserver(markRendered);
    if (!markRendered()) observer.observe(calendar, { childList: true, subtree: true });
  });
  script.addEventListener("error", () => {
    clearTimeout(renderTimeout);
    showFallback("The calendar couldn’t load.");
  });
  document.head.append(script);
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
  if (href.endsWith("#contact")) return "discuss_project";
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
