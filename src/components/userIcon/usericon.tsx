import { useNavigate } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";
import Avatar from "./Avatar";

/** Someone's picture, which opens their profile. For one that only shows, use Avatar. */
const UserIcon = ({ user, style }: { user: BaseUserInfo; style?: string }) => {
    const navigate = useNavigate();

    return (
        <Avatar
            name={user.firstName}
            picture={user.profilePicture}
            style={style}
            title={`View ${user.firstName}'s profile`}
            onClick={() => navigate(`/viewprofile/${user._id}`)}
        />
    );
};

export default UserIcon;
