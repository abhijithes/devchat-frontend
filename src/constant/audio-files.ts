import NotifationSoundOne from "../assets/notification-sounds/one.mp3";
import NotifationSoundTwo from "../assets/notification-sounds/two.mp3";
import NotifationSoundThree from "../assets/notification-sounds/three.mp3";
import MessageRecieveAuidio from "../assets/message-sounds/MessageRecieve.mp3";
import MessageSentAudio from "../assets/message-sounds/MessageSent.mp3";
import CallRingtone from "../assets/call-sounds/call_ringtone.mp3";
import CallWaitingTone from "../assets/call-sounds/call_waiting.mp3";

/** What the settings offer. The first one is used until someone chooses. */
export const NotificationSounds: { name: string; audioId: number; src?: string }[] = [
  { name: "Default", audioId: 1001, src: NotifationSoundOne },
  { name: "Chime", audioId: 1002, src: NotifationSoundTwo },
  { name: "Pop", audioId: 1003, src: NotifationSoundThree },
  { name: "Silent", audioId: 0 },
];

export const MessageSounds = { received: MessageRecieveAuidio, sent: MessageSentAudio };

export { CallRingtone, CallWaitingTone };
