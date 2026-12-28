import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import "./Search.css";

interface SearchProps {
  onSearch: (query: string) => void;
  isDisabled?: boolean;
}

const DEBOUNCE_MS = 300;

const Search: React.FC<SearchProps> = ({ onSearch, isDisabled }) => {
  const [text, setText] = useState("");
  const { t } = useTranslation();

  const onSearchRef = useRef(onSearch);
  useEffect(() => {
    onSearchRef.current = onSearch;
  }, [onSearch]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      onSearchRef.current(text);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [text]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setText(e.target.value);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setText("");
      onSearchRef.current("");
    }
  };

  return (
    <div className="search-container">
      <input
        type="text"
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        placeholder={
          isDisabled
            ? t("search.loadingProfile")
            : `🔍︎ ${t("search.searchUsers")}`
        }
        className="search-input"
        disabled={isDisabled}
      />
    </div>
  );
};

export default Search;