import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface PersonalTasksContextType {
  /** Whether the panel with the personal tasks is open. */
  window: boolean;
  setWindow: (open: boolean) => void;
}

const PersonalTasksContext = createContext<PersonalTasksContextType | undefined>(undefined);

const PersonalTasksContextProvider = ({ children }: { children: ReactNode }) => {
  const [window, setWindow] = useState(false);

  const value = useMemo(() => ({ window, setWindow }), [window]);
  return <PersonalTasksContext.Provider value={value}>{children}</PersonalTasksContext.Provider>;
};

export default PersonalTasksContextProvider;

export const usePersonalTasks = () => {
  const context = useContext(PersonalTasksContext);
  if (!context) throw new Error("usePersonalTasks must be used within PersonalTasksContextProvider");
  return context;
};
