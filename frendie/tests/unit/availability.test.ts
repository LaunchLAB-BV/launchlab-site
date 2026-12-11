import {describe,it,expect} from "vitest";
import {availabilityMatch} from "@/lib/availability";
import type {AvailabilityDto} from "@/lib/nextlevel-types";
const empty:AvailabilityDto={timezone:"Europe/Amsterdam",weekly:[],dateSlots:[],updatedAt:null};
describe("Beschikbaarheid",()=>{
  it("claimt geen match bij ontbrekende voorkeuren",()=>expect(availabilityMatch(empty,"2026-12-07T09:00:00Z","2026-12-07T10:00:00Z")).toBeNull());
  it("vereist het gehele tijdvak en gebruikt de lokale weekdag",()=>{
    const av={...empty,weekly:[{weekday:1,startTime:"10:00",endTime:"12:00"}]};
    expect(availabilityMatch(av,"2026-12-07T09:00:00Z","2026-12-07T11:00:00Z")).toBe(true);
    expect(availabilityMatch(av,"2026-12-07T09:00:00Z","2026-12-07T11:30:00Z")).toBe(false);
  });
  it("een specifieke datum vervangt het standaardrooster; onbeschikbaar gaat voor",()=>{
    const av={...empty,weekly:[{weekday:1,startTime:"10:00",endTime:"12:00"}],dateSlots:[{date:"2026-12-07",startTime:"14:00",endTime:"18:00",available:true}]};
    expect(availabilityMatch(av,"2026-12-07T09:00:00Z","2026-12-07T10:00:00Z")).toBe(false);
    expect(availabilityMatch(av,"2026-12-07T14:00:00Z","2026-12-07T15:00:00Z")).toBe(true);
    av.dateSlots.push({date:"2026-12-07",startTime:"15:30",endTime:"16:00",available:false});
    expect(availabilityMatch(av,"2026-12-07T14:00:00Z","2026-12-07T15:00:00Z")).toBe(false);
  });
});
