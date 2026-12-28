import { useState } from "react";
import { CircularProgress } from "@mui/material";
import { Cancel, Save } from "@mui/icons-material";
import { ChevronsRight } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { Pinnedprojects } from "../../components/pinnedprojects/pinnedprojects";
import { fieldStyle } from "../../components/profile/fieldStyle";
import { EditButton, ProfileField } from "../../components/profile/ProfileField";
import { ProfileHeader } from "../../components/profile/ProfileHeader";
import { SocialLinks } from "../../components/profile/SocialLinks";
import { useProfileEditor } from "../../components/profile/useProfileEditor";
import { getMyId } from "../../utils/token";

type EditableField = "firstName" | "lastName" | "location" | "socials" | "about";

const ProfileEditor = ({ id }: { id: string }) => {
    const [editing, setEditing] = useState<EditableField[]>([]);
    const { user, preview, isLoading, isSaving, isUploading, edit, save, savePicture, reload } = useProfileEditor(
        id,
        () => setEditing([]),
    );

    if (isLoading) {
        return (
            <div className="w-full h-full flex justify-center items-center p-4">
                <div className="flex items-center gap-3 text-gray-600">
                    <CircularProgress size={24} />
                    <p className="text-lg">Loading user profile...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="w-full h-full flex justify-center items-center p-4">
                <div className="text-center">
                    <p className="text-red-600 text-lg mb-4">Failed to fetch user profile</p>
                    <button
                        onClick={() => window.location.reload()}
                        className="bg-black text-white px-6 py-2 rounded-lg font-semibold"
                    >
                        Retry
                    </button>
                </div>
            </div>
        );
    }

    const toggleEdit = (field: EditableField) =>
        setEditing((prev) => (prev.includes(field) ? prev.filter((other) => other !== field) : [...prev, field]));

    const reset = () => {
        reload();
        setEditing([]);
    };

    const isEditingAbout = editing.includes("about");

    return (
        <div>
            <div className="w-full">
                <ProfileHeader
                    user={user}
                    preview={preview}
                    isUploading={isUploading}
                    isSaving={isSaving}
                    onPicture={savePicture}
                />

                <div className="p-5 px-8 border border-zinc-100 space-y-3 group ">
                    <Link
                        className="w-max flex gap-2 items-center  text-cliped-gradient-blue  "
                        to={`/viewprofile/${user._id}/?isViewMode=true`}
                    >
                        <ChevronsRight size={17} className="text-blue-500 group-hover:translate-x-1 transition-all" />
                        View in public mode
                    </Link>
                </div>

                {/* Edit Profile Form */}
                <div className="bg-white border border-t-0 border-gray-100 p-2 sm:p-4 md:p-8">
                    <div className="flex items-center justify-between mb-8">
                        <h2 className="text-lg md:text-2xl font-bold text-gray-900">Edit Profile</h2>
                        <div className="flex gap-3">
                            <button
                                onClick={reset}
                                disabled={isSaving}
                                className="flex items-center gap-2 px-2 md:px-4 md:py-2 rounded-lg border transition-all duration-200 border-gray-300 text-gray-700 hover:bg-gray-50 disabled:border-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed"
                            >
                                <Cancel className="w-5 h-5" />
                                Reset
                            </button>
                            <button
                                onClick={save}
                                disabled={isSaving}
                                className={`flex items-center gap-2 px-2 md:px-4 py-2 rounded-lg transition-all duration-200 ${
                                    isSaving
                                        ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                                        : "bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:transform hover:scale-105"
                                }`}
                            >
                                <Save className="w-5 h-5" />
                                {isSaving ? (
                                    "Saving..."
                                ) : (
                                    <>
                                        Save <span className="hidden md:block">Changes</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-3 md:space-y-6 max-w-full">
                        <ProfileField
                            label="First Name"
                            name="firstName"
                            maxLength={30}
                            value={user.firstName}
                            onChange={(e) => edit({ firstName: e.target.value })}
                            isEditing={editing.includes("firstName")}
                            disabled={isSaving}
                        >
                            <EditButton
                                label="first name"
                                onClick={() => toggleEdit("firstName")}
                                disabled={isSaving}
                            />
                        </ProfileField>
                        <ProfileField
                            label="Last Name"
                            name="lastName"
                            maxLength={30}
                            value={user.lastName ?? ""}
                            onChange={(e) => edit({ lastName: e.target.value })}
                            isEditing={editing.includes("lastName")}
                            disabled={isSaving}
                        >
                            <EditButton label="last name" onClick={() => toggleEdit("lastName")} disabled={isSaving} />
                        </ProfileField>
                        {/* The address can't be changed here */}
                        <ProfileField label="Email" type="email" value={user.email} readOnly isEditing={false} />
                        <ProfileField
                            label="Location"
                            name="location"
                            value={user.location ?? ""}
                            onChange={(e) => edit({ location: e.target.value })}
                            isEditing={editing.includes("location")}
                            disabled={isSaving}
                        >
                            <EditButton label="location" onClick={() => toggleEdit("location")} disabled={isSaving} />
                        </ProfileField>

                        <SocialLinks
                            links={user.socials ?? []}
                            isEditing={editing.includes("socials")}
                            disabled={isSaving}
                            onToggleEdit={() => toggleEdit("socials")}
                            onChange={(socials) => edit({ socials })}
                        />

                        {/* About */}
                        <div className="flex flex-col sm:flex-row md:gap-4 p-4 rounded-xl border border-zinc-200 transition-colors duration-200">
                            <label
                                htmlFor="about"
                                className="text-base md:text-lg font-semibold text-gray-700 md:min-w-[120px] sm:mt-2"
                            >
                                About
                            </label>
                            <div className="flex-1 flex flex-col gap-3">
                                <textarea
                                    id="about"
                                    value={user.about ?? ""}
                                    maxLength={300}
                                    onChange={(e) => edit({ about: e.target.value })}
                                    placeholder="Write something about yourself..."
                                    rows={user.about ? 7 : 1}
                                    className={`w-full resize-none ${fieldStyle(isEditingAbout)}`}
                                    disabled={!isEditingAbout || isSaving}
                                />
                                <div className="flex justify-between items-center">
                                    <EditButton
                                        label="about"
                                        onClick={() => toggleEdit("about")}
                                        disabled={isSaving}
                                    />
                                    <span className="text-sm text-gray-500">{user.about?.length ?? 0}/300</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <Pinnedprojects user={user} handleChange={reload} />
        </div>
    );
};

export default function ProfilePage() {
    const id = getMyId();
    return id ? <ProfileEditor id={id} /> : <Navigate to="/login" replace />;
}
