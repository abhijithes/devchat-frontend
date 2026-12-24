import { GoogleLogin } from "@react-oauth/google";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { useState, type FormEvent } from "react";
import { getRemovalPlan, removeAccount } from "../../services/account-service";
import { logout } from "../../utils/logout";
import DialogueBox from "../dailogue-box/dialogueBox";
import Spinner from "../loaders/Spinner";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/** Says what removing the account does, and removes it once the person has proved who they are. */
const RemoveAccountDialog = ({ onClose }: { onClose: () => void }) => {
    const [understood, setUnderstood] = useState(false);
    const [password, setPassword] = useState("");

    const { data: plan, isPending, isError } = useQuery({
        queryKey: ["removalPlan"],
        queryFn: getRemovalPlan,
        // Projects may have changed since the dialog was last open.
        gcTime: 0,
        retry: false,
    });

    const removal = useMutation({
        mutationFn: removeAccount,
        onSuccess: () => logout(),
    });
    const failure = (removal.error as AxiosError<{ message?: string }> | null)?.response?.data?.message;
    const isRemoving = removal.isPending || removal.isSuccess;

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        removal.mutate({ password });
    };

    return (
        <DialogueBox
            heading="Remove account"
            onClose={() => !isRemoving && onClose()}
            className="w-[92vw] max-w-lg max-h-[90vh] overflow-y-auto"
        >
            {isPending && (
                <div className="centered h-40">
                    <Spinner />
                </div>
            )}
            {isError && <p className="text-zinc-600 mt-4">This isn't available right now. Please try again later.</p>}
            {plan && (
                <form onSubmit={handleSubmit} className="text-sm text-zinc-700 space-y-4 mt-3">
                    <ul className="list-disc pl-5 space-y-2">
                        <li>Your profile, personal tasks and notifications are deleted.</li>
                        <li>
                            Messages, files and comments that others can see stay, but under the name "Removed user". You
                            leave your groups.
                        </li>
                        {plan.handedOver.length > 0 && (
                            <li>
                                These projects get a new owner:{" "}
                                {plan.handedOver.map(({ name, newOwner }) => `${name} (${newOwner})`).join(", ")}.
                            </li>
                        )}
                        {plan.deleted.length > 0 && (
                            <li className="text-red-600">
                                These projects are deleted with their tasks and files, because nobody else is in them:{" "}
                                {plan.deleted.join(", ")}.
                            </li>
                        )}
                    </ul>

                    <label className="flex items-center gap-3 font-medium cursor-pointer">
                        <input
                            type="checkbox"
                            checked={understood}
                            onChange={(e) => setUnderstood(e.target.checked)}
                            className="w-5 h-5 shrink-0 accent-red-600"
                        />
                        I understand that this can't be undone.
                    </label>

                    <div>
                        <label htmlFor="removal-password" className="input-label">
                            Your password
                        </label>
                        <input
                            id="removal-password"
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="input-field mt-1"
                        />
                    </div>

                    {removal.isError && (
                        <p role="alert" className="text-red-600">
                            {failure ?? "Your account couldn't be removed. Please try again."}
                        </p>
                    )}

                    <div className="flex justify-end gap-3">
                        <button type="button" onClick={onClose} disabled={isRemoving} className="input-grad-btn-invert">
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!understood || !password || isRemoving}
                            className="font-medium text-white bg-red-600 px-5 py-2 rounded-md hover:bg-red-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            {isRemoving ? "Removing..." : "Remove my account"}
                        </button>
                    </div>

                    {plan.usesGoogle && googleClientId && understood && !isRemoving && (
                        <div className="border-t border-zinc-200 pt-4 space-y-3">
                            <p>If you always sign in with Google, confirm there instead. This removes your account.</p>
                            <GoogleLogin
                                text="continue_with"
                                onSuccess={({ credential }) => removal.mutate({ credential })}
                            />
                        </div>
                    )}
                </form>
            )}
        </DialogueBox>
    );
};

export default RemoveAccountDialog;
