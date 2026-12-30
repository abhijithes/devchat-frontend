import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import ChangePasswordDialog from "../../components/change-password/ChangePasswordDialog";
import NotificationSetting from "../../components/notifications/NotificationSetting";
import RemoveAccountDialog from "../../components/remove-account/RemoveAccountDialog";
import { useSnackBar } from "../../components/snack-bar/snack-bar-context";
import { NotificationSounds } from "../../constant/audio-files";
import { getAccountSettings, saveActiveStatus } from "../../services/account-service";
import { logout } from "../../utils/logout";
import { getTheme, setTheme, type Theme } from "../../utils/theme";

const themes: { value: Theme; name: string }[] = [
  { value: "light", name: "Light" },
  { value: "dark", name: "Dark" },
  { value: "system", name: "System Default" },
];

const UserSettingsPage = () => {
  const [selectedTheme, setSelectedTheme] = useState(getTheme);
  const [selectedSound, setSelectedSound] = useState(1001);
  const [isRemovingAccount, setIsRemovingAccount] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const { showSnackBar } = useSnackBar();
  const queryClient = useQueryClient();

  const { data: settings } = useQuery({
    queryKey: ["accountSettings"],
    queryFn: getAccountSettings,
  });
  const activeStatus = useMutation({
    mutationFn: saveActiveStatus,
    onSuccess: (saved) => queryClient.setQueryData(["accountSettings"], { ...settings, ...saved }),
    onError: () => showSnackBar("Your active status couldn't be changed. Please try again.", "error", 3000),
  });
  // While it is being saved, the box already shows the new choice.
  const isShownActive = activeStatus.isPending ? activeStatus.variables : (settings?.showActiveStatus ?? true);

  const handleChangeTheme = (theme: Theme) => {
    setTheme(theme);
    setSelectedTheme(theme);
  };

  const handleLogout = () => {
    logout();
  };

  // Load saved sound on mount
  useEffect(() => {
    const savedSound = localStorage.getItem("DEV_CHATS_NOTI_SOUND");
    if (savedSound) {
      setSelectedSound(Number(savedSound));
    }
  }, []);

  const hanldeChangeNotificationSound = (id: string) => {
    localStorage.setItem("DEV_CHATS_NOTI_SOUND", id);

    setSelectedSound(Number(id));
    const selected = NotificationSounds.find(
      (s) => s.audioId === Number(id)
    );

    if (selected && selected.src) {
      const audio = new Audio(selected.src);
      audio
        .play()
        .catch(() =>
          console.warn("Autoplay blocked: user interaction required.")
        );
    }
  };

  return (
    <div className="min-h-screen w-full bg-white text-gray-900 ">
      <div className="w-full mx-auto px-5 space-y-10">
        <header className="mb-8">
          <h1 className="text-3xl font-semibold">User Settings</h1>
          <p className="text-gray-600 mt-2">
            Manage your preferences and account settings.
          </p>
        </header>

        {/* Theme Customization */}
        <section>
          <h2 className="text-xl font-medium mb-3">Theme Customization</h2>
          <select
            value={selectedTheme}
            onChange={(e) => handleChangeTheme(e.target.value as Theme)}
            aria-label="Theme"
            className="w-full md:w-1/2 border border-gray-300 rounded-md p-2 focus:outline-none focus:ring focus:border-black bg-transparent"
          >
            {themes.map(({ value, name }) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </section>

        <NotificationSetting />

        {/* Notification Sound */}
        <section>
          <h2 className="text-xl font-medium mb-3">Notification Sound</h2>
          <select
            value={selectedSound}
            onChange={(e) => hanldeChangeNotificationSound(e.target.value)}
            className="w-full md:w-1/2 border border-gray-300 rounded-md p-2 focus:outline-none focus:ring focus:border-black bg-transparent"
          >
            {NotificationSounds.map((sound) => (
              <option key={sound.audioId} value={sound.audioId}>
                {sound.name}
              </option>
            ))}
          </select>
        </section>

        {/* Active Status */}
        <section>
          <h2 className="text-xl font-medium mb-3">Active Status</h2>
          <label className="flex items-center gap-3 w-max max-w-full cursor-pointer">
            <input
              type="checkbox"
              checked={isShownActive}
              onChange={(e) => activeStatus.mutate(e.target.checked)}
              disabled={!settings || activeStatus.isPending}
              className="w-5 h-5 shrink-0 accent-black cursor-pointer"
            />
            <span className="text-gray-700">
              Show me as active to other users
            </span>
          </label>
          <p className="text-sm text-gray-600 mt-2">
            When this is off, others see you as offline. You still get their
            messages, and their calls if you turned on notifications.
          </p>
        </section>

        {/* Password */}
        <section>
          <h2 className="text-xl font-medium mb-3">Password</h2>
          <button
            onClick={() => setIsChangingPassword(true)}
            className="text-sm font-medium border border-gray-300 px-5 py-2 rounded-md hover:bg-gray-100 transition"
          >
            Change Password
          </button>
        </section>

        {/* Logout */}
        <section>
          <button
            onClick={handleLogout}
            className="text-red-600 font-medium hover:underline transition"
          >
            Log Out
          </button>
        </section>

        {/* Remove Account */}
        <section>
          <h2 className="text-xl font-medium mb-3 text-red-600">Danger Zone</h2>
          <p className="text-gray-600 mb-3">
            Removing your account can't be undone. You will see what happens to
            your projects and messages before you confirm.
          </p>
          <button
            onClick={() => setIsRemovingAccount(true)}
            className="text-sm font-medium text-white bg-red-600 px-5 py-2 rounded-md hover:bg-red-700 transition"
          >
            Remove Account
          </button>
        </section>
      </div>
      {isChangingPassword && (
        <ChangePasswordDialog
          usesGoogle={settings?.usesGoogle ?? false}
          onClose={() => setIsChangingPassword(false)}
        />
      )}
      {isRemovingAccount && (
        <RemoveAccountDialog onClose={() => setIsRemovingAccount(false)} />
      )}
    </div>
  );
};

export default UserSettingsPage;
