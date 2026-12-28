import { GoogleLogin } from "@react-oauth/google";
import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { changePassword } from "../../services/account-service";
import { errorMessage } from "../../utils/error-message";
import { MIN_PASSWORD_LENGTH, newPasswordProblem } from "../../utils/newPassword";
import { renewPushSubscription } from "../../utils/pushNotifications";
import { getUserPublicInfo, saveSession } from "../../utils/token";
import DialogueBox from "../dailogue-box/dialogueBox";
import { useSnackBar } from "../snack-bar/snack-bar-context";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

interface ChangePasswordDialogProps {
    /** Google can then confirm who this is, in place of the current password. */
    usesGoogle: boolean;
    onClose: () => void;
}

const ChangePasswordDialog = ({ usesGoogle, onClose }: ChangePasswordDialogProps) => {
    const [current, setCurrent] = useState("");
    const [password, setPassword] = useState("");
    const [repeated, setRepeated] = useState("");
    const { showSnackBar } = useSnackBar();

    const change = useMutation({
        mutationFn: changePassword,
        onSuccess: ({ token, publicData }) => {
            // The old session has ended here too.
            saveSession(token, publicData);
            renewPushSubscription();
            showSnackBar("Your password was changed. Your other devices were logged out.", "success", 4000);
            onClose();
        },
    });

    const problem = newPasswordProblem(password, repeated);
    // Not while the second one is still being typed
    const isProblemShown = Boolean(problem && password && repeated.length >= password.length);

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        change.mutate({ password: current, newPassword: password });
    };

    return (
        <DialogueBox
            heading="Change password"
            onClose={() => !change.isPending && onClose()}
            className="w-[92vw] max-w-lg max-h-[90vh] overflow-y-auto"
        >
            <form onSubmit={handleSubmit} className="text-sm text-zinc-700 space-y-4 mt-3">
                <p>Your other devices are logged out when you change it.</p>

                <div>
                    <label htmlFor="current-password" className="input-label">
                        Current password
                    </label>
                    <input
                        id="current-password"
                        type="password"
                        autoComplete="current-password"
                        value={current}
                        onChange={(e) => setCurrent(e.target.value)}
                        className="input-field mt-1"
                    />
                    <Link
                        to="/forgot-password"
                        state={{ email: getUserPublicInfo()?.email }}
                        className="inline-block mt-1 text-zinc-600 underline hover:text-black"
                    >
                        Forgot it?
                    </Link>
                </div>
                <div>
                    <label htmlFor="new-password" className="input-label">
                        New password, at least {MIN_PASSWORD_LENGTH} characters
                    </label>
                    <input
                        id="new-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="input-field mt-1"
                    />
                </div>
                <div>
                    <label htmlFor="repeated-password" className="input-label">
                        Repeat new password
                    </label>
                    <input
                        id="repeated-password"
                        type="password"
                        autoComplete="new-password"
                        value={repeated}
                        onChange={(e) => setRepeated(e.target.value)}
                        className="input-field mt-1"
                    />
                </div>

                {(isProblemShown || change.isError) && (
                    <p role="alert" className="text-red-600">
                        {isProblemShown
                            ? problem
                            : errorMessage(change.error, "Your password couldn't be changed. Please try again.")}
                    </p>
                )}

                <div className="flex justify-end gap-3">
                    <button type="button" onClick={onClose} disabled={change.isPending} className="input-grad-btn-invert">
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!current || Boolean(problem) || change.isPending}
                        className="input-grad-btn disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        {change.isPending ? "Saving..." : "Change password"}
                    </button>
                </div>

                {usesGoogle && googleClientId && (
                    <div className="border-t border-zinc-200 pt-4 space-y-3">
                        <p>
                            No password yet, because you sign in with Google? Fill in the new one, then confirm with Google
                            instead of your current password.
                        </p>
                        {!problem && !change.isPending && (
                            <GoogleLogin
                                text="continue_with"
                                onSuccess={({ credential = "" }) => change.mutate({ credential, newPassword: password })}
                            />
                        )}
                    </div>
                )}
            </form>
        </DialogueBox>
    );
};

export default ChangePasswordDialog;
