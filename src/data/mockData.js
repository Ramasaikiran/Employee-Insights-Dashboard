export const MOCK_EMPLOYEES = Array.from({ length: 120 }, (_, i) => {
  const cities = ["Mumbai","Delhi","Bangalore","Hyderabad","Chennai","Pune","Kolkata","Ahmedabad","Jaipur","Noida"];
  const depts = ["Engineering","Marketing","Sales","Finance","HR","Operations","Product","Design"];
  const statuses = ["Active","Active","Active","Inactive"];
  const firstNames = ["Arjun","Priya","Rahul","Sneha","Kiran","Ananya","Vikram","Divya","Rohit","Meera","Aditya","Pooja","Suresh","Nisha","Rajesh"];
  const lastNames = ["Sharma","Patel","Singh","Kumar","Reddy","Nair","Mehta","Gupta","Joshi","Iyer","Verma","Agarwal","Malhotra","Bose","Rao"];
  const firstName = firstNames[i % firstNames.length];
  const lastName = lastNames[(i + 3) % lastNames.length];
  return {
    id: i + 1,
    name: `${firstName} ${lastName}`,
    department: depts[i % depts.length],
    city: cities[i % cities.length],
    salary: 300000 + Math.floor(((i * 137) % 1700001)),
    status: statuses[i % statuses.length],
    email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}@company.com`,
    phone: `+91 ${9000000000 - i * 7}`,
  };
});
