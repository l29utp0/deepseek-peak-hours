# DeepSeek peak hours

A DeepSeek Harness web add-on that shows whether DeepSeek API peak hours are active.

The add-on adds a chip to the composer dock, and to the New Session options row on the new-session screen. The chip reads "Peak · ends in …" or "Off-peak · next peak in …" and shows the countdown to the next change. It appears only when the session's effective selected model routes through a DeepSeek provider (DeepSeek Account or DeepSeek API); it is hidden when another provider is selected or no model is selected. Click the chip to open the "DeepSeek peak hours" details panel with:

- The weekly schedule in local time and UTC
- Current Chinese public holiday status and the next bundled holiday
- Source links and the schedule as-of date

The add-on is display-only. It makes no network requests and does not change the selected model, send messages, or trigger any other action. The interface is English-only in this version.

## Peak-hours schedule

DeepSeek's API peak hours are 01:00–04:00 and 06:00–10:00 UTC on weekdays, excluding Chinese public holidays. All other times are off-peak. DeepSeek bills off-peak usage at half the peak rate.

## Holiday calendars

The add-on bundles the official Chinese public holiday dates for 2026 and 2027. A year without a bundled calendar still follows the weekday peak schedule, but holidays in that year are not exempted. The details panel says "Holiday calendar not loaded for YYYY" in that case.

## Configuration

The plugin exposes these volatile Config fields:

- `peakWindows`: weekly peak windows as `{ start, end }` pairs in UTC, using `HH:MM`
- `weekdays`: UTC weekday numbers, 0 = Sunday through 6 = Saturday
- `holidays`: map from year to ISO date strings (`YYYY-MM-DD`)
- `asOf`: schedule as-of date
- `sourceUrl`: DeepSeek pricing source link
- `holidaySources`: map from year to official holiday notice links

Override these fields in the plugin's configuration to change the schedule or holiday data.
