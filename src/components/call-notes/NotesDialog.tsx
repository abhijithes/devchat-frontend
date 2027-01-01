import { Lock, MicVocal, NotebookPen, Sparkles } from "lucide-react";
import { useId } from "react";
import Overlay from "../group-details/Overlay";

/** The services that the server uses (services/callNotes/ there). People have to know who gets what they say. */
const SPEECH_SERVICE = "Deepgram";
const WRITING_SERVICE = "Cloudflare";

const FACTS = [
    { icon: MicVocal, text: `What each person says goes to ${SPEECH_SERVICE}, a speech service, and comes back as text. DevChat doesn't keep the sound.` },
    { icon: Sparkles, text: `After the call, ${WRITING_SERVICE}'s AI writes a short summary with suggested tasks from that text. Everyone in this chat sees it.` },
    { icon: Lock, text: "Only the people in the call can read everything that was said. Anyone in it can stop the notes at any time." },
];

interface NotesDialogProps {
    text: string;
    /** The words on the buttons. Without `yes`, there is nothing to agree to. */
    yes?: string;
    no: string;
    onAnswer: (agrees: boolean) => void;
}

/** What notes mean for the people in a call. Everyone reads it before they agree, the person who asks too. */
const NotesDialog = ({ text, yes, no, onAnswer }: NotesDialogProps) => {
    const id = useId();
    return (
        // A press beside it is no answer. It is above the call.
        <Overlay onClose={() => {}} locked className="!z-[5100] items-end sm:items-center sm:p-5">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby={`${id}-title`}
                aria-describedby={`${id}-text`}
                className="w-full sm:max-w-100 max-h-full overflow-y-auto p-6 rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl transition-transform duration-200 ease-out starting:translate-y-8 motion-reduce:transition-none"
            >
                <span className="size-12 centered rounded-full bg-violet-100 text-violet-700">
                    <NotebookPen size={22} aria-hidden="true" />
                </span>
                <h3 id={`${id}-title`} className="mt-4 text-[19px] leading-snug font-semibold">
                    Take notes of this call?
                </h3>
                <p id={`${id}-text`} className="mt-1.5 text-[15px] text-zinc-600">
                    {text}
                </p>
                {yes && (
                    <ul className="mt-4 p-3.5 space-y-3 rounded-xl bg-zinc-100 text-sm text-zinc-800">
                        {FACTS.map(({ icon: Icon, text }) => (
                            <li key={text} className="flex gap-2.5">
                                <Icon size={17} aria-hidden="true" className="shrink-0 mt-0.5 text-violet-700" />
                                {text}
                            </li>
                        ))}
                    </ul>
                )}
                <div className="flex gap-2.5 mt-5.5">
                    <button type="button" autoFocus onClick={() => onAnswer(false)} className="flex-1 !py-2.5 input-grad-btn-invert">
                        {no}
                    </button>
                    {yes && (
                        <button type="button" onClick={() => onAnswer(true)} className="flex-1 !py-2.5 input-grad-btn">
                            {yes}
                        </button>
                    )}
                </div>
            </div>
        </Overlay>
    );
};

export default NotesDialog;
