import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import DateRangePicker from "./DateRangePicker";

describe("DateRangePicker", () => {
  it("emits a range when a preset is clicked", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker value={{ since: "2026-06-01", until: "2026-06-30" }} onChange={onChange} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hôm nay" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    const arg = onChange.mock.calls[0][0];
    expect(arg.since).toBe(arg.until); // single day
  });

  it("emits when the since date input changes", () => {
    const onChange = vi.fn();
    render(
      <DateRangePicker value={{ since: "2026-06-01", until: "2026-06-30" }} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-06-10" } });
    expect(onChange).toHaveBeenCalledWith({ since: "2026-06-10", until: "2026-06-30" });
  });
});
