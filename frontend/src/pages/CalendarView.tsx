import { useEffect, useState } from "react";
import { Calendar, dateFnsLocalizer } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { enUS } from "date-fns/locale/en-US";
import Modal from "react-modal";
import { supabase } from "../lib/supabaseClient";

import "react-big-calendar/lib/css/react-big-calendar.css";

const locales = { "en-US": enUS };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

const IRELAND_TZ = "Europe/Dublin";

Modal.setAppElement("#root");

export function CalendarView() {
  const [events, setEvents] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ title: "", start: "", end: "" });
  const [userId, setUserId] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<any | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
    });
  }, []);

  const loadEvents = async () => {
    if (!userId) return;

    const { data, error } = await supabase
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .order("start_time", { ascending: true });

    if (error) {
      console.error("Error loading events:", error.message);
      return;
    }

    const converted = data.map((e: any) => ({
      ...e,
      start: toZonedTime(new Date(e.start_time), IRELAND_TZ),
      end: toZonedTime(new Date(e.end_time), IRELAND_TZ),
    }));

    setEvents(converted);
  };

  useEffect(() => {
    if (userId) loadEvents();
  }, [userId]);

  const createEvent = async () => {
    if (!userId || !form.title || !form.start || !form.end) {
      alert("Please fill in all fields.");
      return;
    }

    const { error } = await supabase.from("calendar_events").insert([
      {
        user_id: userId,
        title: form.title,
        start_time: new Date(form.start),
        end_time: new Date(form.end),
      },
    ]);

    if (error) {
      console.error("Error adding event:", error.message);
      alert("Failed to add event. Check console.");
      return;
    }

    setIsOpen(false);
    setForm({ title: "", start: "", end: "" });
    loadEvents();
  };

  const updateEvent = async () => {
  if (!selectedEvent) return;

  const { error } = await supabase
    .from("calendar_events")
    .update({
      title: form.title,
      start_time: new Date(form.start),
      end_time: new Date(form.end),
    })
    .eq("id", selectedEvent.id);

  if (error) {
    console.error("Error updating event:", error.message);
    alert("Failed to update event.");
    return;
  }

    setIsEditOpen(false);
    setSelectedEvent(null);
    loadEvents();
};

const deleteEvent = async () => {
  if (!selectedEvent) return;

  const { error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", selectedEvent.id);

  if (error) {
    console.error("Error deleting event:", error.message);
    alert("Failed to delete event.");
    return;
  }

    setIsEditOpen(false);
    setSelectedEvent(null);
    loadEvents();
  };

  return (
    <div
        className="calendar-wrapper calendar-full"
        style={{
          display: "flex",
          flexDirection: "column",
          height: "80vh",
          width: "90%",
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "1rem",
          boxSizing: "border-box",     
        }}
      >
      <h2 className="calendar-title"> Study Calendar </h2>

    <button
      onClick={() => setIsOpen(true)}
      className="calendar-add-btn"
    >
      Add Event
    </button>

    <div style={{ flex: 1, overflowY: "auto" }}>
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        views={["month", "week", "day"]}
        style={{ height: "100%", width: "100%" }}
        onSelectEvent={(event) => {
          setSelectedEvent(event);
          setForm({
            title: event.title,
            start: event.start.toISOString().slice(0, 16),
            end: event.end.toISOString().slice(0, 16)
          });

          setIsEditOpen(true);
        }}
      eventPropGetter={(event) => ({
        style: {
          backgroundColor: "#370b8eff", 
          color: "white", 
          borderRadius: "0.5rem",
          border: "none",
      },
   })}
      />
      </div>

      <Modal
        isOpen={isOpen}
        onRequestClose={() => setIsOpen(false)}
        className="calendar-modal"
        overlayClassName="calendar-overlay"
      >
        <h3>Create Event</h3>

        <input
           type="text"
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
        />

        <input
          type="datetime-local"
          value={form.start}
          onChange={(e) => setForm({ ...form, start: e.target.value })}
        />

        <input
          type="datetime-local"
          value={form.end}
          onChange={(e) => setForm({ ...form, end: e.target.value })}
        />

        <div className="button-group">
          <button onClick={createEvent} className="save-btn">
            Save
          </button>
          <button onClick={() => setIsOpen(false)} className="cancel-btn">
            Cancel
          </button>
        </div>
      </Modal>

      <Modal
          isOpen={isEditOpen}
          onRequestClose={() => setIsEditOpen(false)}
          className="calendar-modal"
          overlayClassName="calendar-overlay"
      >
          <h3>Edit Event</h3>

          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />

          <input
            type="datetime-local"
            value={form.start}
            onChange={(e) => setForm({ ...form, start: e.target.value })}
          />

          <input
            type="datetime-local"
            value={form.end}
            onChange={(e) => setForm({ ...form, end: e.target.value })}
          />

          <div className="button-group">
            <button onClick={updateEvent} className="save-btn">
              Save Changes
            </button>
            <button onClick={deleteEvent} className="delete-btn">
              Delete Event
            </button>
            <button onClick={() => setIsEditOpen(false)} className="cancel-btn">
              Cancel
            </button>
          </div>
        </Modal>
    </div>
  );
}