import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import AuthCard from "../components/auth/AuthCard";
import { authField, authLabel, authLink, authSubmit } from "../components/auth/fieldStyle";
import { requestPasswordReset, resetPassword } from "../services/auth-service";
import { MIN_PASSWORD_LENGTH, newPasswordProblem } from "../utils/newPassword";
import { saveSession } from "../utils/token";

/** Asks for the email first, then for the mailed code and a new password. */
const ForgotPassword = () => {
    const location = useLocation() as { state: { email?: string } | null };
    const [email, setEmail] = useState(location.state?.email ?? "");
    const [codesSent, setCodesSent] = useState(0);
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [repeated, setRepeated] = useState("");
    const [problem, setProblem] = useState("");

    const reset = useMutation({
        mutationFn: resetPassword,
        onSuccess: ({ token, publicData }) => {
            saveSession(token, publicData);
            // A full page load, so everything starts with the new session.
            window.location.assign("/");
        },
    });
    const request = useMutation({
        mutationFn: requestPasswordReset,
        onSuccess: () => {
            setCode("");
            setCodesSent((count) => count + 1);
        },
    });
    const isCodeStep = codesSent > 0;
    const isBusy = request.isPending || reset.isPending || reset.isSuccess;

    const sendCode = () => {
        setProblem("");
        reset.reset();
        request.mutate(email);
    };

    const changeEmail = () => {
        setCodesSent(0);
        setProblem("");
        reset.reset();
        request.reset();
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        if (!isCodeStep) return sendCode();

        const found = newPasswordProblem(password, repeated) ?? "";
        setProblem(found);
        reset.reset();
        request.reset();
        if (!found) reset.mutate({ email, code, password });
    };

    const sentMessage =
        codesSent > 1 ? "A new code is on its way. The old one no longer works." : "Check your email for the code.";
    const error = problem || reset.error?.message || request.error?.message;

    return (
        <AuthCard
            heading="Reset password"
            error={error}
            success={isCodeStep && !error ? sentMessage : undefined}
        >
            <form onSubmit={handleSubmit} className="text-black space-y-4">
                {!isCodeStep ? (
                    <>
                        <p className="text-sm text-gray-600">
                            Enter the email of your account. We'll send you a code to choose a new password.
                        </p>
                        <div>
                            <label htmlFor="reset-email" className={authLabel}>
                                Email
                            </label>
                            <input
                                id="reset-email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Email"
                                className={authField}
                                required
                            />
                        </div>
                    </>
                ) : (
                    <>
                        <p className="text-sm text-gray-600 wrap-anywhere">
                            If <strong>{email}</strong> has an account, the code is on its way. It works for 5 minutes. Please
                            look in your spam folder too.
                        </p>
                        <div>
                            <label htmlFor="reset-code" className={authLabel}>
                                Code
                            </label>
                            <input
                                id="reset-code"
                                type="text"
                                inputMode="numeric"
                                autoComplete="one-time-code"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="8 digits"
                                className={authField}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="reset-password" className={authLabel}>
                                New password
                            </label>
                            <input
                                id="reset-password"
                                type="password"
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
                                className={authField}
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="reset-repeated" className={authLabel}>
                                Repeat new password
                            </label>
                            <input
                                id="reset-repeated"
                                type="password"
                                autoComplete="new-password"
                                value={repeated}
                                onChange={(e) => setRepeated(e.target.value)}
                                placeholder="Repeat new password"
                                className={authField}
                                required
                            />
                        </div>
                    </>
                )}

                <button type="submit" disabled={isBusy} className={authSubmit}>
                    {isBusy ? "Processing..." : isCodeStep ? "Save and sign in" : "Send code"}
                </button>

                {isCodeStep && (
                    <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm">
                        <button type="button" onClick={sendCode} disabled={isBusy} className={authLink}>
                            Send a new code
                        </button>
                        <button type="button" onClick={changeEmail} disabled={isBusy} className={authLink}>
                            Use another email
                        </button>
                    </div>
                )}

                <p className="text-center text-sm text-gray-600 pt-1">
                    <Link to="/login" className={authLink}>
                        Back to login
                    </Link>
                </p>
            </form>
        </AuthCard>
    );
};

export default ForgotPassword;
