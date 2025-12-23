import { useEffect, useState } from "react";
import * as me from "../../api/me.js";
import * as eo from "../../api/eo.js";
import Stat from "../../components/Stat.jsx";

export default function EODash(){
  const [data,set]=useState(null);
  const [notifications,setNotifications]=useState([]);
  
  useEffect(()=>{
    me.dashboard().then(set);
    eo.fetchNotifications().then(setNotifications);
  },[]);

  if(!data) return <div className="card small">Loading…</div>;

  return (
    <div className="row cols-3">
      <Stat label="Today’s events" value={data.today?.events?.length||0} emoji="📅"/>
      <Stat label="Gym today" value={data.today?.gym?.length||0} emoji="💪"/>
      <Stat label="Pending workshop requests" value={notifications.length} emoji="📨"/>
    </div>
  );
}
