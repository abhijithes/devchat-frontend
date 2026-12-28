import { useRef } from "react";
import { CircularProgress } from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import avatar from "../../assets/avatar.jpg";
import type { Profile } from "../../types/user";

interface ProfileHeaderProps {
    user: Profile;
    /** The new picture, while it is being saved. */
    preview: string | null;
    isUploading: boolean;
    isSaving: boolean;
    onPicture: (file: File) => void;
}

export const ProfileHeader = ({ user, preview, isUploading, isSaving, onPicture }: ProfileHeaderProps) => {
    const inputRef = useRef<HTMLInputElement>(null);

    return (
        <div className="bg-gradient-to-l from-zinc-50 to-white rounded-t-2xl border border-b-0 border-gray-100 p-3 md:p-8">
            <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="relative group">
                    <div className="w-32 h-32 rounded-xl border-4 border-white overflow-hidden">
                        <img
                            src={user.profilePicture || preview || avatar}
                            alt="Profile"
                            className="w-full h-full object-cover"
                        />
                        {(isUploading || isSaving) && (
                            <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                                <CircularProgress size={30} className="text-white" />
                            </div>
                        )}
                    </div>
                    <button
                        onClick={() => inputRef.current?.click()}
                        aria-label="Change your picture"
                        className="absolute -bottom-2 -right-2 bg-gradient-to-r from-zinc-800 to-zinc-600 text-white p-2 rounded-full hover:shadow-xl transform hover:scale-105 transition-all duration-200"
                        disabled={isUploading}
                    >
                        <CloudUpload className="w-5 h-5" />
                    </button>
                    <input
                        type="file"
                        className="hidden"
                        ref={inputRef}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) onPicture(file);
                        }}
                        accept="image/*"
                    />
                </div>

                <div className="flex-1 text-center md:text-left">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        {user.firstName} {user.lastName}
                    </h1>
                    <p className="text-gray-600 mb-3 flex items-center justify-center md:justify-start gap-2">
                        <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                        Member since{" "}
                        {new Date(user.createdAt).toLocaleDateString("en-US", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                        })}
                    </p>
                    <p className="text-gray-700 leading-relaxed text-left">
                        {user.about || "No bio yet. Write something about yourself!"}
                    </p>
                </div>
            </div>
        </div>
    );
};
