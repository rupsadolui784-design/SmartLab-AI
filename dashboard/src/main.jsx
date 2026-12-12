import React, { useState } from "react";
import { createRoot } from "react-dom/client";

import "./style.css";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";

import Login from "./pages/Login";
import Signup from "./pages/Signup";

import Dashboard from "./pages/Dashboard";
import DigitalTwin from "./pages/DigitalTwin";
import Computers from "./pages/Computers";
import AIPrediction from "./pages/AIPrediction";
import Alerts from "./pages/Alerts";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import IssueReports from "./pages/IssueReports";

import MonitoringSelection from "./pages/MonitoringSelection";


/* =========================================================
   MAIN APPLICATION
========================================================= */

function App() {

  const [activePage, setActivePage] =
    useState("Dashboard");


  /* =======================================================
     SELECTED COMPUTER FOR AI ANALYSIS
  ======================================================= */

  const [analysisPC, setAnalysisPC] =
    useState(null);


  /* =======================================================
     SIGNUP SCREEN
  ======================================================= */

  const [showSignup, setShowSignup] =
    useState(false);


  /* =======================================================
     MONITORING SETUP
  ======================================================= */

  const [monitoringSetup, setMonitoringSetup] =
    useState(null);


  /* =======================================================
     AUTHENTICATION STATE
  ======================================================= */

  const [user, setUser] = useState(() => {

    try {

      const savedUser =
        localStorage.getItem(
          "smartlab_logged_user"
        );

      if (!savedUser) {
        return null;
      }

      return JSON.parse(savedUser);

    } catch (error) {

      console.error(
        "Unable to restore logged-in user:",
        error
      );

      localStorage.removeItem(
        "smartlab_logged_user"
      );

      return null;

    }

  });


  /* =======================================================
     LOGIN
  ======================================================= */

  function handleLogin(loggedUser) {

    setUser(loggedUser);

    localStorage.setItem(
      "smartlab_logged_user",
      JSON.stringify(loggedUser)
    );

    setShowSignup(false);

    setActivePage("Dashboard");

    setAnalysisPC(null);

    setMonitoringSetup(null);

    localStorage.removeItem(
      "smartlab_monitoring_setup"
    );
  }


  /* =======================================================
     LOGOUT
  ======================================================= */

  function handleLogout() {

    localStorage.removeItem(
      "smartlab_logged_user"
    );

    localStorage.removeItem(
      "smartlab_monitoring_setup"
    );

    setMonitoringSetup(null);

    setUser(null);

    setShowSignup(false);

    setAnalysisPC(null);

    setActivePage("Dashboard");

  }


  /* =======================================================
     OPEN FULL AI ANALYSIS
  ======================================================= */

  function openFullAnalysis(pc) {

    setAnalysisPC(pc);

    setActivePage("AI & Prediction");

  }


  /* =======================================================
     ROLE
  ======================================================= */

  const role =
    String(user?.role || "")
      .toLowerCase();


  const isAdmin =
    role === "admin";

  const isTeacher =
    role === "teacher";

  const isTechnician =
    role === "technician";


  /* =======================================================
     PAGE ACCESS CONTROL
  ======================================================= */

  function canAccessPage(page) {

    /* ---------------- ADMIN ---------------- */

    if (isAdmin) {
      return true;
    }


    /* ---------------- TEACHER ---------------- */

    if (isTeacher) {

      return [
        "Dashboard",
        "Computers",
        "AI & Prediction",
        "Alerts",
        "Issue Reports"
      ].includes(page);

    }


    /* ---------------- TECHNICIAN ---------------- */

    if (isTechnician) {

      return [
        "Dashboard",
        "Digital Twin",
        "Computers",
        "AI & Prediction",
        "Alerts",
        "Reports",
        "Issue Reports"
      ].includes(page);

    }


    return false;

  }


  /* =======================================================
     PAGE ROUTING
  ======================================================= */

  function renderPage() {

    /*
       Extra protection.

       If a user manually tries to open a page that their
       role does not have permission to access, return them
       to Dashboard.
    */

    if (!canAccessPage(activePage)) {

      return (

        <Dashboard
          user={user}
          setActivePage={setActivePage}
          onViewAnalysis={openFullAnalysis}
        />

      );

    }


    switch (activePage) {


      /* ---------------------------------------------------
         DASHBOARD
      --------------------------------------------------- */

      case "Dashboard":

        return (

          <Dashboard
            user={user}
            setActivePage={setActivePage}
            onViewAnalysis={openFullAnalysis}
          />

        );


      /* ---------------------------------------------------
         DIGITAL TWIN
      --------------------------------------------------- */

      case "Digital Twin":

        return (

          <DigitalTwin
            onViewAnalysis={openFullAnalysis}
          />

        );


      /* ---------------------------------------------------
         COMPUTERS
      --------------------------------------------------- */

      case "Computers":

        return <Computers />;


      /* ---------------------------------------------------
         AI & PREDICTION
      --------------------------------------------------- */

      case "AI & Prediction":

        return (

          <AIPrediction
            selectedPC={analysisPC}
          />

        );


      /* ---------------------------------------------------
         ALERTS
      --------------------------------------------------- */

      case "Alerts":

        return <Alerts />;


      /* ---------------------------------------------------
         REPORTS

         Teacher DOES NOT have access.
         Technician DOES have access.
      --------------------------------------------------- */

      
case "Reports": {
  if (!isAdmin && !isTechnician) {
    return (
      <Dashboard
        user={user}
        setActivePage={setActivePage}
        onViewAnalysis={openFullAnalysis}
      />
    );
  }

  const monitoringMode =
    typeof monitoringSetup === "string"
      ? monitoringSetup
      : monitoringSetup?.mode ??
        monitoringSetup?.monitoringMode ??
        monitoringSetup?.selectedMode ??
        "real";

  return (
    <Reports
      monitoringMode={monitoringMode}
    />
  );
}


      /* ---------------------------------------------------
         ISSUE REPORTS
      --------------------------------------------------- */

      case "Issue Reports":

        return (
          <IssueReports
            user={user}
          />
        );


      /* ---------------------------------------------------
         SETTINGS

         Only Admin can access Settings.
      --------------------------------------------------- */

      case "Settings":

        if (!isAdmin) {

          return (
            <Dashboard
              user={user}
              setActivePage={setActivePage}
              onViewAnalysis={openFullAnalysis}
            />
          );

        }

        return (
          <Settings
            user={user}
          />
        );


      /* ---------------------------------------------------
         DEFAULT
      --------------------------------------------------- */

      default:

        return (

          <Dashboard
            user={user}
            setActivePage={setActivePage}
            onViewAnalysis={openFullAnalysis}
          />

        );

    }

  }


  /* =======================================================
     LOGIN / SIGNUP SCREENS
  ======================================================= */

  if (!user) {

    /* -----------------------------------------------------
       SIGNUP
    ----------------------------------------------------- */

    if (showSignup) {

      return (

        <Signup

          onSignupSuccess={() => {
            setShowSignup(false);
          }}

          onShowLogin={() => {
            setShowSignup(false);
          }}

        />

      );

    }


    /* -----------------------------------------------------
       LOGIN
    ----------------------------------------------------- */

    return (

      <Login

        onLogin={handleLogin}

        onShowSignup={() => {
          setShowSignup(true);
        }}

      />

    );

  }


  /* =======================================================
     MONITORING SELECTION
  ======================================================= */

  if (user && !monitoringSetup) {

    return (

      <MonitoringSelection

        onSelectMode={(setup) => {
  setMonitoringSetup(setup);
  localStorage.setItem(
    "smartlab_monitoring_setup",
    JSON.stringify(setup)
  );
}}

      />

    );

  }


  /* =======================================================
     MAIN SMARTLAB APPLICATION
  ======================================================= */

  return (

    <div className="app-shell">


      {/* ===================================================
          SIDEBAR
      =================================================== */}

      <Sidebar

        user={user}

        activePage={activePage}

        setActivePage={(page) => {

          /*
             Prevent unauthorized navigation even if
             something tries to call setActivePage().
          */

          if (canAccessPage(page)) {

            setActivePage(page);

          } else {

            setActivePage("Dashboard");

          }

        }}

      />


      {/* ===================================================
          MAIN CONTENT
      =================================================== */}

      <div className="main-content">


        {/* -------------------------------------------------
            HEADER
        ------------------------------------------------- */}

        <Header

          user={user}

          setActivePage={(page) => {

            if (canAccessPage(page)) {

              setActivePage(page);

            } else {

              setActivePage("Dashboard");

            }

          }}

          activePage={activePage}

          onLogout={handleLogout}

        />


        {/* -------------------------------------------------
            CURRENT PAGE
        ------------------------------------------------- */}

        {renderPage()}


      </div>


    </div>

  );

}


/* =========================================================
   APPLICATION START
========================================================= */

createRoot(
  document.getElementById("root")
).render(
  <App />
);