import type {
  InferGetStaticPropsType,
  GetStaticProps,
  GetStaticPaths,
  GetServerSideProps,
} from "next";
import { connectToDatabase } from "@/lib/db";
import ThemeOne from "@/themes/themeOne/Index";
import ThemeTwo from "@/themes/themeTwo/Index";
import ThemeThree from "@/themes/themeThree/Index";
import ThemeFour from "@/themes/themeFour/Index";
import ThemeFive from "@/themes/themeFive/Index";

interface Person {
  data: [
    {
      slug?: string;
      firstName?: string;
      middleName?: string;
      lastName?: string;
      dob?: string;
      death?: string;
      facebookLink?: string;
      linkedinLink?: string;
      twitterLink?: string;
      uploadDatas?: {
        [key: number]: string[]; // Assuming the keys are numbers and values are string arrays
      };
      color?: string;
    }
  ];
}
type UploadDatasType = {
  age: string[];
};

// export const getStaticPaths: GetStaticPaths = async () => {
//   try {
//     const res = await fetch(`${process.env.NEXTAUTH_URL}/api/slugs/get-slugs`);
//     if (!res.ok) {
//       throw new Error("Failed to fetch slugs");
//     }
//     const repo = await res.json();
//     // console.log(repo.users, "REPOOOO");
//     const { users } = repo;
//     console.log(users);

//     let pathHolder: string[] = [];

//     const paths = users.map((user: any) => {
//       const { userData } = user;

//       userData.map((userInfo: any) => {
//         pathHolder.push(userInfo.slug);
//       });
//       return pathHolder;
//     });

//     console.log(paths[0], "PATHSS");

//     return {
//       paths: paths[0],
//       fallback: false,
//     };
//   } catch (error) {
//     console.error("Error fetching slugs:", error);
//     return {
//       paths: [],
//       fallback: false,
//     };
//   }
// };

export const getServerSideProps: GetServerSideProps<{ data: any }> = async (
  context
) => {
  const slug = `/${context.params?.slug}`;
  const client = await connectToDatabase();
  try {
    // Read only the matching timeline. Never send the user record itself
    // (email, password hash) to the page.
    const user = await client
      .db()
      .collection("users")
      .findOne(
        { "userData.slug": slug },
        { projection: { _id: 0, userData: { $elemMatch: { slug } } } }
      );

    const data = user?.userData;
    if (!data || data.length === 0) {
      return { notFound: true };
    }
    return { props: { data: JSON.parse(JSON.stringify(data)) } };
  } catch (error) {
    console.error("Error loading timeline:", error);
    return { notFound: true };
  } finally {
    client.close();
  }
};

export default function Page({ data }: { data: any }) {
  const { theme } = data[0]; // Assuming userData is an array with one element
  // console.log(theme, "THEME");
  // console.log(data, "DATA ON CLIENT");
  let themeComponent;

  switch (theme) {
    case 1:
      themeComponent = <ThemeOne data={data} />;
      break;
    case 2:
      themeComponent = <ThemeTwo data={data} />;
      break;
    case 3:
      themeComponent = <ThemeThree data={data} />;
      break;
    case 4:
      themeComponent = <ThemeFour data={data} />;
      break;
    case 5:
      themeComponent = <ThemeFive data={data} />;
      break;
    default:
      themeComponent = null; // Handle default case if theme is not 1, 2, or 3
      break;
  }

  return themeComponent;
}
