export interface BaseUserInfo {
  firstName: string;
  lastName?: string;
  email: string;
  _id: string;
  profilePicture?: string;
  /** The account was removed. Its old messages stay. */
  removed?: boolean;
}
