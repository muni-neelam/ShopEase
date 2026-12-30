import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import api from "../../services/api";
import apiUrl from "../../../apiUrl.json";

export default function useCheckout(endpoint) {
  const { search } = useLocation();
  const buy = new URLSearchParams(search).get("buy");
  const [state, setState] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setState({});
    Promise.all([
      api.get(apiUrl.ReviewOrder, { signal, params: { buy } }),
      api.get(endpoint, { signal }),
    ]).then(([summary, saved]) => {
      if (!signal.aborted) setState({ summary: summary.data, saved: saved.data });
    }).catch(error => {
      if (!signal.aborted) setState({ error: error.response?.data?.message || "Couldn’t load checkout. Please try again." });
    });
    return () => controller.abort();
  }, [endpoint, buy]);

  return { ...state, search };
}
