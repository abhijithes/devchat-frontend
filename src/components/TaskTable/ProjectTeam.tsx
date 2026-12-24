import { Link } from "react-router-dom";
import type { BaseUserInfo } from "../../constant/types";

const ProjectTeam = ({ members }: { members: BaseUserInfo[] }) => (
    <section className="rounded-2xl bg-white border border-gray-200  overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900">Project Team</h2>
        </div>
        <div className="p-6">
            <div className="flex flex-wrap gap-3">
                {members.map((member) => (
                    <Link to={`/viewprofile/${member._id}`} key={member._id} className="block">
                        <div className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3 border border-gray-200 hover:bg-gray-100 transition-colors min-w-0">
                            <div className="flex-shrink-0">
                                {member.profilePicture ? (
                                    <img
                                        src={member.profilePicture}
                                        alt={`${member.firstName} ${member.lastName}`}
                                        className="w-10 h-10 rounded-full object-cover border-2 border-white "
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-100 to-blue-200 border-2 border-white  flex items-center justify-center">
                                        <span className="text-blue-600 text-sm font-semibold">
                                            {member.firstName?.[0]}
                                            {member.lastName?.[0]}
                                        </span>
                                    </div>
                                )}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                    {member.firstName} {member.lastName}
                                </p>
                                <p className="text-xs text-gray-500 truncate">{member.email}</p>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    </section>
);

export default ProjectTeam;
