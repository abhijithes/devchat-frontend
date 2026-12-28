import type { ReactNode } from "react";

interface AuthCardProps {
    heading: string;
    error?: string;
    success?: string;
    children: ReactNode;
}

/** The frame of the pages for people who aren't logged in. */
const AuthCard = ({ heading, error, success, children }: AuthCardProps) => (
    <div className="bg-gradient-to-tr from-violet-100 via-white to-violet-100 flex justify-center items-center min-h-screen">
        <div className="md:border border-zinc-200 px-8 py-10 max-w-md w-full">
            <h2 className="text-center text-3xl bg-violet-500 text-transparent bg-clip-text mb-7 p-2 font-bold">{heading}</h2>

            {error && (
                <div role="alert" className="bg-red-100 text-red-700 p-2 rounded mb-4 text-center">
                    {error}
                </div>
            )}
            {success && (
                <div role="status" className="bg-green-100 text-green-700 p-2 rounded mb-4 text-center">
                    {success}
                </div>
            )}

            {children}
        </div>
    </div>
);

export default AuthCard;
