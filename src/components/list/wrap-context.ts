import { createContext, useContext } from "react";

/** `List wrap` 을 줄에 내린다. */
const ListWrapContext = createContext(false);

const useListWrap = () => useContext(ListWrapContext);

export { ListWrapContext, useListWrap };
