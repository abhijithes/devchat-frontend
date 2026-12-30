// Whether someone looks at DevChat here. The server sends messages to the phone when nobody does,
// although it may still be open on a computer.

/** Nobody touches the computer for this long: they are probably gone. */
export const IDLE_MS = 2 * 60 * 1000;

// Everything that shows that someone is there. Scrolling comes with one of these.
const SIGNS = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"] as const;

type Listener = (isLooking: boolean) => void;

const listeners = new Set<Listener>();
const isInView = () => document.visibilityState === "visible";

let isThere = true;
let timer: ReturnType<typeof setTimeout>;

/** Only right while something watches it, as the live connection always does. */
export const isLooking = () => isInView() && isThere;

let last = true;
const tell = () => {
    if (isLooking() === last) return;
    last = isLooking();
    listeners.forEach((listener) => listener(last));
};

const onSign = () => {
    isThere = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
        isThere = false;
        tell();
    }, IDLE_MS);
    tell();
};

// Coming back to the tab is a sign too.
const onVisibility = () => (isInView() ? onSign() : tell());

/** Calls back whenever someone starts or stops looking. Answers how to end that. */
export const watchLooking = (listener: Listener) => {
    if (listeners.size === 0) {
        onSign();
        last = isLooking();
        SIGNS.forEach((sign) => window.addEventListener(sign, onSign, { passive: true, capture: true }));
        document.addEventListener("visibilitychange", onVisibility);
    }
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        clearTimeout(timer);
        SIGNS.forEach((sign) => window.removeEventListener(sign, onSign, { capture: true }));
        document.removeEventListener("visibilitychange", onVisibility);
    };
};

const isMobile = () =>
    /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) ||
    // An iPad says that it is a Mac.
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** A phone shows a notification for a message that comes now, so the app itself stays quiet. */
export const isLeftToPhone = () =>
    isMobile() && !isLooking() && "Notification" in window && Notification.permission === "granted";

/**
 * The address of this browser's push messages, for the server to leave out: a computer with DevChat open
 * makes a sound by itself. A phone puts the app to sleep, so there they are needed.
 */
export const ownPushAddress = async () => {
    if (isMobile()) return undefined;
    const registration = await navigator.serviceWorker?.getRegistration("/");
    return (await registration?.pushManager?.getSubscription())?.endpoint;
};
