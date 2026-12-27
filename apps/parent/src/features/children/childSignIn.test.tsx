// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddChildForm } from "./AddChildForm";
import { childName, signInLine, withSignIn } from "./childSignIn";

const mutate = vi.fn();
vi.mock("./useChildren", () => ({ useAddChild: () => ({ mutate, isPending: false, isError: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  mutate.mockClear();
});

describe("how a child signs in", () => {
  it("sends only the chosen way, tidied", () => {
    const data = { child_email: " Kid@Example.com ", child_username: " Tolu.A " };
    expect(withSignIn(data, "username")).toEqual({ child_email: undefined, child_username: "tolu.a" });
    expect(withSignIn(data, "email")).toEqual({ child_email: "Kid@Example.com", child_username: undefined });
  });

  it("names and describes a child with or without an email", () => {
    const byUsername = { full_name: null, username: "tolu.a", email: null };
    expect([childName(byUsername), signInLine(byUsername)]).toEqual(["tolu.a", "Signs in as tolu.a"]);
    const byEmail = { full_name: "Tolu A", email: "tolu@example.com" };
    expect([childName(byEmail), signInLine(byEmail)]).toEqual(["Tolu A", "tolu@example.com"]);
  });
});

describe("adding a child", () => {
  async function fillTheRest(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText("Set a password for your child"), "secret12");
    await user.type(screen.getByLabelText("Child's date of birth"), "2016-05-01");
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Add child" }));
  }

  it("asks for a username first, with no email", async () => {
    const user = userEvent.setup();
    render(<AddChildForm />);
    expect(screen.queryByLabelText("Child's email")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Child's username"), "Tolu.A");
    await fillTheRest(user);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0][0]).toMatchObject({ child_username: "tolu.a", child_email: undefined });
  });

  it("refuses a username the server would refuse", async () => {
    const user = userEvent.setup();
    render(<AddChildForm />);
    await user.type(screen.getByLabelText("Child's username"), "a b");
    await fillTheRest(user);
    expect(await screen.findByText(/Use 3 to 30 letters/)).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("can use the child's own email, leaving a half-typed username behind", async () => {
    const user = userEvent.setup();
    render(<AddChildForm />);
    await user.type(screen.getByLabelText("Child's username"), "x");
    await user.click(screen.getByRole("radio", { name: /Their own email/ }));
    await user.type(screen.getByLabelText("Child's email"), "kid@example.com");
    await fillTheRest(user);
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0][0]).toMatchObject({ child_email: "kid@example.com", child_username: undefined });
  });
});
