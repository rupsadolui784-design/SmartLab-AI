import React, { useEffect, useRef, useState } from "react";

function Header({
  user,
  activePage,
  setActivePage,
  onLogout
}) {

  const [search, setSearch] = useState("");
  const searchInputRef = useRef(null);

  const displayName =
    user?.full_name ||
    user?.username ||
    "Administrator";

  const initial =
    displayName.charAt(0).toUpperCase();


  /* =========================================================
     CTRL + K SEARCH SHORTCUT
  ========================================================= */

  useEffect(() => {

    function handleShortcut(event) {

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k"
      ) {

        event.preventDefault();

        searchInputRef.current?.focus();

      }

    }

    window.addEventListener(
      "keydown",
      handleShortcut
    );

    return () => {

      window.removeEventListener(
        "keydown",
        handleShortcut
      );

    };

  }, []);


  /* =========================================================
     SEARCH
  ========================================================= */

  function handleSearch(event) {

    const value =
      event.target.value;

    setSearch(value);

    if (
      value.trim() &&
      activePage !== "Computers"
    ) {

      setActivePage("Computers");

    }

  }


  /* =========================================================
     NOTIFICATIONS
  ========================================================= */



  return (

    <header className="top-header">

      {/* =====================================================
          BREADCRUMB
      ===================================================== */}

      <div className="breadcrumb">

        <span>
          SmartLab AI
        </span>

        <span>
          /
        </span>

        <strong>
          {activePage}
        </strong>

      </div>


      <div className="header-actions">


        {/* ===================================================
            SEARCH
        =================================================== */}

        <div className="search-box">

          <span>
            ⌕
          </span>

          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder="Search computers..."
          />

          <kbd>
            Ctrl K
          </kbd>

        </div>


        {/* ===================================================
            NOTIFICATIONS
        =================================================== */}

        <button
  className="icon-button"
  type="button"
  onClick={() => setActivePage("Alerts")}
  title="View alerts"
  aria-label="View alerts"
>
  🔔
  <span className="notification-dot"></span>
</button>


        {/* ===================================================
            USER AVATAR
        =================================================== */}

        <div
          className="header-avatar"
          title={displayName}
        >

          {initial}

        </div>


        {/* ===================================================
            LOGOUT
        =================================================== */}

        <button
          className="header-logout-button"
          type="button"
          onClick={onLogout}
        >

          Logout

        </button>


      </div>

    </header>

  );

}

export default Header;