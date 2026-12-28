import { endpoints } from "../constant/constant";
import type { SignedInUser } from "../types/user";
import api from "../utils/axios";
import { errorMessage } from "../utils/error-message";

export interface Session {
    token: string;
    publicData: SignedInUser;
}

export interface Registration {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    /** From verifyOtp: proof that this email was verified. */
    verificationToken: string;
}

/** Posts, and fails with a message that can be shown. */
const post = async <T>(url: string, body: object, fallback: string): Promise<T> => {
    try {
        const { data } = await api.post<T>(url, body);
        return data;
    } catch (error) {
        throw new Error(errorMessage(error, fallback));
    }
};

export const login = (email: string, password: string) =>
    post<Session>(endpoints.login, { email, password }, "Failed to connect to the server");

export const register = (registration: Registration) =>
    post<unknown>(endpoints.register, registration, "Failed to connect to the server");

export const signInWithGoogle = (credential: string) =>
    post<Session>(endpoints.googleLogin, { credential }, "Google sign-in failed");

export const sendOtp = (email: string) =>
    post<unknown>(endpoints.optSend, { email }, "Having issues with email verification. Try later.");

/** The server before December 2026 answers without a token. */
export const verifyOtp = (email: string, otp: string) =>
    post<{ verificationToken?: string }>(
        endpoints.otpVerify,
        { email, otp },
        "Having trouble verifying your OTP. Try later.",
    );

export const requestPasswordReset = (email: string) =>
    post<unknown>(endpoints.forgotPassword, { email }, "The code couldn't be sent. Please try again later.");

/** Sets the new password and signs in with it. */
export const resetPassword = (reset: { email: string; code: string; password: string }) =>
    post<Session>(endpoints.resetPassword, reset, "Your password couldn't be reset. Please try again later.");
