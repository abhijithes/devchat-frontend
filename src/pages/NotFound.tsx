import { Link } from "react-router-dom";

const NotFound = () => (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center">
        <h1 className="heading">This page doesn't exist</h1>
        <p className="text-zinc-500">The link may be old or mistyped.</p>
        <Link to="/select-project" className="input-grad-btn mt-3 !px-5">
            Go to your projects
        </Link>
    </div>
);

export default NotFound;
