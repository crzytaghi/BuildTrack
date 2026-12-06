import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '@prisma/client';

type TemplateSub = { name: string; keywords: string[] };
type TemplateMain = { name: string; subs: TemplateSub[] };

export const CATEGORY_TEMPLATE: TemplateMain[] = [
  {
    name: 'Pre-Construction & Soft Costs',
    subs: [
      { name: 'Architect & Design', keywords: ['Architect', 'Design/Interior Design', 'Interior Design', 'Blueprinting', 'Plans', 'Printing'] },
      { name: 'Engineering', keywords: ['Engineer', 'Structural Engineer', 'Civil'] },
      { name: 'Surveying', keywords: ['Survey', 'Plat', 'Easement'] },
      { name: 'Testing & Inspections', keywords: ['Testing', 'Soil Test', 'Inspection', 'Asbestos', 'Energy Report'] },
      { name: 'Permits & Fees', keywords: ['Permits', 'Permit', 'Impact Fee', 'Application Fee', 'County Clerk'] },
      { name: 'Insurance', keywords: ['Builders Risk', 'Policy', 'Bond'] },
    ],
  },
  {
    name: 'Site & General Conditions',
    subs: [
      { name: 'Demolition & Site Prep', keywords: ['Demolition', 'Demo', 'Site Prep', 'Grading', 'Chemical Treatments', 'Termite', 'Pest Control'] },
      { name: 'Temporary Facilities', keywords: ['Port-A-Can', 'Porta Potty', 'Portable Toilet', 'Fencing/Temp', 'Temp Fence', 'Jobsite Camera', 'Camera', 'Rental'] },
      { name: 'Waste & Cleanup', keywords: ['Dumpster/Trash', 'Dumpster', 'Trash', 'Haul', 'Cleaning', 'Clean Up'] },
      { name: 'Jobsite Utilities', keywords: ['Utilities - Jobsite', 'Utilities', 'Electric Bill', 'Water Meters', 'Water Meter', 'Water Tap'] },
    ],
  },
  {
    name: 'Foundation & Structure',
    subs: [
      { name: 'Foundation & Concrete', keywords: ['Foundation/Slab/Concrete', 'Foundation', 'Slab', 'Concrete', 'Piers'] },
      { name: 'Structural Steel', keywords: ['Steel', 'Beams', 'I-Beam'] },
    ],
  },
  {
    name: 'Framing',
    subs: [
      { name: 'Framing Labor', keywords: ['Framer', 'Frame Labor'] },
      { name: 'Lumber & Siding', keywords: ['Framing Materials/Lumber (Including Siding)', 'Lumber', 'Siding', 'Hangers', 'LVL', 'Sheathing', 'Bolts'] },
      { name: 'Trusses', keywords: ['Framing Materials/Trusses', 'Truss'] },
    ],
  },
  {
    name: 'Exterior & Envelope',
    subs: [
      { name: 'Windows & Exterior Doors', keywords: ['Windows', 'Window', 'Exterior Doors', 'Front Door'] },
      { name: 'Roofing & Gutters', keywords: ['Roofing', 'Roof', 'Gutters', 'Gutter'] },
      { name: 'Stucco', keywords: ['Plaster'] },
      { name: 'Exterior Stone', keywords: ['Stone', 'Masonry', 'Mason', 'Brick'] },
      { name: 'Insulation', keywords: ['Spray Foam', 'Batt'] },
      { name: 'Garage Door', keywords: ['Garage'] },
    ],
  },
  {
    name: 'Mechanical, Electrical & Plumbing',
    subs: [
      { name: 'Electrical Labor', keywords: ['Electrician', 'Electrical', 'Wiring'] },
      { name: 'Electrical Fixtures', keywords: ['Light Fixtures', 'Lighting', 'Lights'] },
      { name: 'Plumbing Labor', keywords: ['Plumber', 'Plumbing'] },
      { name: 'Plumbing Fixtures', keywords: ['Faucets', 'Toilets', 'Sinks', 'Water Heater'] },
      { name: 'HVAC', keywords: ['Air Condition/HVAC', 'Air Conditioning', 'AC', 'Heating', 'Ductwork'] },
      { name: 'Fire Sprinkler', keywords: ['Fire Sprinkler System', 'Sprinkler'] },
      { name: 'Security / Audio & Video', keywords: ['Security System/Audio & Video', 'Security', 'Alarm', 'Audio', 'Video', 'Low Voltage'] },
      { name: 'Elevator', keywords: ['Lift'] },
    ],
  },
  {
    name: 'Interior Finishes',
    subs: [
      { name: 'Drywall', keywords: ['Dry Wall', 'Sheetrock', 'Tape and Float'] },
      { name: 'Paint', keywords: ['Paint/Labor & Materials', 'Paint Materials', 'Painter', 'Painting'] },
      { name: 'Tile Labor', keywords: ['Tile Install', 'Tile Setter'] },
      { name: 'Tile Materials', keywords: ['Tile', 'Grout'] },
      { name: 'Wood Floors', keywords: ['Flooring', 'Hardwood', 'Floors'] },
      { name: 'Trim Labor', keywords: ['Trim', 'Carpentry', 'Finish Carpentry'] },
      { name: 'Cabinets & Trim Materials', keywords: ['Cabinets/Trim Materials', 'Cabinets', 'Millwork', 'Molding', 'Baseboard'] },
      { name: 'Interior Doors & Hardware', keywords: ['Interior Doors', 'Hardware', 'Door Hardware', 'Knobs', 'Pulls'] },
      { name: 'Stairs & Railings', keywords: ['Metal Railing/Stairs', 'Railing', 'Stairs', 'Handrail'] },
      { name: 'Glass & Mirrors', keywords: ['Shower Glass', 'Mirror', 'Glass'] },
      { name: 'Appliances', keywords: ['Refrigerator', 'Range', 'Dishwasher'] },
      { name: 'Fireplace', keywords: ['Gas Logs'] },
    ],
  },
  {
    name: 'Exterior Site & Landscaping',
    subs: [
      { name: 'Landscaping', keywords: ['Sod', 'Irrigation', 'Lawn', 'Trees'] },
      { name: 'Driveway & Walkways', keywords: ['Driveway/Walkway', 'Driveway', 'Walkway', 'Flatwork'] },
      { name: 'Permanent Fencing', keywords: ['Fencing/Permanent', 'Fence', 'Gate'] },
    ],
  },
  {
    name: 'Miscellaneous',
    subs: [{ name: 'Misc Materials', keywords: ['Misc/Materials', 'Misc', 'Miscellaneous', 'Supplies'] }],
  },
];

type Db = PrismaClient | Prisma.TransactionClient;

const norm = (s: string) => s.trim().toLowerCase();

/** Adds any template categories the company is missing; existing names (case-insensitive) are reused. */
export const createTemplateCategories = async (db: Db, companyId: string) => {
  const existing = await db.category.findMany({ where: { companyId } });
  for (const main of CATEGORY_TEMPLATE) {
    let parent = existing.find((c) => !c.parentId && norm(c.name) === norm(main.name));
    if (!parent) {
      parent = await db.category.create({ data: { id: `cat_${randomUUID()}`, companyId, name: main.name } });
    }
    const parentId = parent.id;
    const missing = main.subs.filter(
      (sub) => !existing.some((c) => c.parentId === parentId && norm(c.name) === norm(sub.name)),
    );
    if (missing.length > 0) {
      await db.category.createMany({
        data: missing.map((sub) => ({ id: `cat_${randomUUID()}`, companyId, name: sub.name, parentId, keywords: sub.keywords })),
      });
    }
  }
};
